import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const payload = await req.json();
    console.log('📥 Kie AI image callback received:', JSON.stringify(payload, null, 2));

    // Extract from payload.data since Kie.ai wraps response in data object
    const taskId = payload.data?.taskId || payload.taskId;
    const state = payload.data?.state || payload.state;
    const code = payload.code;
    const resultJson = payload.data?.resultJson || payload.resultJson;
    const result = payload.data?.result || payload.result;

    if (!taskId) {
      console.error('❌ No taskId in callback payload');
      console.error('Payload structure:', JSON.stringify(payload, null, 2));
      return new Response(
        JSON.stringify({ error: 'taskId is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('🔍 Searching for generation with taskId:', taskId);

    // Find the generation record by taskId - try multiple strategies
    let generation = null;
    let fetchError = null;
    
    // Strategy 1: Get all recent processing/pending generations and search manually
    // This is more reliable than JSONB queries which can be tricky
    const { data: recentGens, error: fetchErr } = await supabaseClient
      .from('image_generations')
      .select('*')
      .in('status', ['processing', 'pending'])
      .order('created_at', { ascending: false })
      .limit(20);
    
    console.log(`📊 Found ${recentGens?.length || 0} recent generations to search`);
    
    if (recentGens && recentGens.length > 0) {
      // Search through all recent generations
      generation = recentGens.find(gen => {
        const response = gen.webhook_response;
        const matchesTaskId = response?.taskId === taskId;
        const matchesKieJobId = response?.kieJobId === taskId;
        
        if (matchesTaskId || matchesKieJobId) {
          console.log(`✅ Found matching generation: ${gen.id}`, {
            taskId: response?.taskId,
            kieJobId: response?.kieJobId,
            status: gen.status
          });
          return true;
        }
        return false;
      });
      
      if (!generation) {
        console.log('⚠️ No matching generation found in recent records');
        console.log('Recent generation taskIds:', recentGens.map(g => ({
          id: g.id,
          taskId: g.webhook_response?.taskId,
          kieJobId: g.webhook_response?.kieJobId
        })));
      }
    } else {
      console.error('❌ Failed to fetch recent generations:', fetchErr);
      fetchError = fetchErr;
    }

    if (!generation) {
      console.error('❌ Generation not found for taskId:', taskId);
      console.error('Fetch errors:', { error1, fetchError });
      return new Response(
        JSON.stringify({ error: 'Generation not found', taskId }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('✅ Found generation:', generation.id, 'Mode:', generation.mode);

    // Check if job failed
    if (state === 'fail' || code === 501) {
      console.log('❌ Job failed, refunding user');
      
      // Update status to failed
      await supabaseClient
        .from('image_generations')
        .update({ status: 'failed' })
        .eq('id', generation.id);

      // Refund user - image generation costs ₹5
      await supabaseClient.rpc('update_user_credits', {
        p_user_id: generation.user_id,
        p_amount: 5,
        p_type: 'purchase',
        p_description: 'Refund for failed image generation'
      });

      console.log('✅ Refund processed for failed image generation');

      return new Response(
        JSON.stringify({ success: true, status: 'failed', refunded: true }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if job succeeded
    if (state === 'success' && code === 200) {
      console.log('✅ Job succeeded, extracting image URL');
      
      // Extract image URL from resultJson or result
      let imageUrl = null;
      const dataToCheck = resultJson || result;
      
      try {
        if (dataToCheck) {
          console.log('🔍 Checking result data for image URL');
          console.log('📦 Data structure:', JSON.stringify(dataToCheck, null, 2));
          
          // Strategy 0: Check if resultJson is a string and parse it
          if (typeof dataToCheck === 'string') {
            try {
              dataToCheck = JSON.parse(dataToCheck);
              console.log('✅ Parsed resultJson string:', JSON.stringify(dataToCheck, null, 2));
            } catch (e) {
              console.error('❌ Failed to parse resultJson string:', e);
            }
          }
          
          // Strategy 1: Check resultUrls array (Kie.ai format)
          if (dataToCheck.resultUrls && Array.isArray(dataToCheck.resultUrls) && dataToCheck.resultUrls.length > 0) {
            imageUrl = dataToCheck.resultUrls[0];
            console.log('✅ Found URL in resultUrls array:', imageUrl);
          }
          
          // Strategy 2: Check outputs array (common format)
          if (!imageUrl && dataToCheck.outputs) {
            if (Array.isArray(dataToCheck.outputs) && dataToCheck.outputs.length > 0) {
              imageUrl = dataToCheck.outputs[0];
              console.log('✅ Found URL in outputs array:', imageUrl);
            } else if (typeof dataToCheck.outputs === 'object') {
              imageUrl = dataToCheck.outputs.image_url || dataToCheck.outputs.url || dataToCheck.outputs[0];
              console.log('✅ Found URL in outputs object:', imageUrl);
            }
          }
          
          // Strategy 3: Check top-level fields
          if (!imageUrl) {
            imageUrl = dataToCheck.image_url || dataToCheck.url || dataToCheck.output || dataToCheck.image;
            if (imageUrl) console.log('✅ Found URL in top-level fields:', imageUrl);
          }
          
          // Strategy 4: Check if result is array with direct URL
          if (!imageUrl && Array.isArray(dataToCheck) && dataToCheck.length > 0) {
            imageUrl = dataToCheck[0];
            if (imageUrl) console.log('✅ Found URL in array:', imageUrl);
          }
          
          // Strategy 5: Check data.outputs (some APIs wrap in data object)
          if (!imageUrl && dataToCheck.data?.outputs) {
            if (Array.isArray(dataToCheck.data.outputs) && dataToCheck.data.outputs.length > 0) {
              imageUrl = dataToCheck.data.outputs[0];
              if (imageUrl) console.log('✅ Found URL in data.outputs:', imageUrl);
            }
          }
        }
        
        if (!imageUrl) {
          console.error('❌ No image URL found in result data');
        }
      } catch (error) {
        console.error('❌ Error extracting image URL:', error);
      }

      if (imageUrl) {
        // Update generation with image URL
        await supabaseClient
          .from('image_generations')
          .update({ 
            status: 'completed',
            image_url: imageUrl
          })
          .eq('id', generation.id);

        console.log('✅ Image generation completed successfully');

        return new Response(
          JSON.stringify({ success: true, status: 'completed', imageUrl }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } else {
        console.error('❌ No image URL found in result, refunding user');
        
        // Update status to failed
        await supabaseClient
          .from('image_generations')
          .update({ status: 'failed' })
          .eq('id', generation.id);

        // Refund user
        await supabaseClient.rpc('update_user_credits', {
          p_user_id: generation.user_id,
          p_amount: 5,
          p_type: 'purchase',
          p_description: 'Refund for image generation (no URL found)'
        });

        console.log('✅ Refund processed (no URL found)');

        return new Response(
          JSON.stringify({ success: true, status: 'failed', refunded: true, reason: 'No image URL' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    console.log('⚠️ Unhandled callback state:', { state, code });
    
    return new Response(
      JSON.stringify({ success: true, message: 'Callback received but not processed' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('❌ Callback error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
