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

    const { taskId, state, code, resultJson, result } = payload;

    if (!taskId) {
      console.error('❌ No taskId in callback payload');
      return new Response(
        JSON.stringify({ error: 'taskId is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('🔍 Searching for generation with taskId:', taskId);

    // Find the generation record by taskId using multiple query strategies
    let generation = null;
    let fetchError = null;
    
    // Try strategy 1: JSONB path query
    const { data: generations1, error: error1 } = await supabaseClient
      .from('image_generations')
      .select('*')
      .or(`webhook_response->taskId.eq.${taskId},webhook_response->kieJobId.eq.${taskId}`)
      .order('created_at', { ascending: false })
      .limit(1);
    
    if (generations1 && generations1.length > 0) {
      generation = generations1[0];
      console.log('✅ Found generation via JSONB query:', generation.id);
    } else {
      console.log('⚠️ JSONB query failed, trying raw search...');
      
      // Try strategy 2: Get recent generations and search manually
      const { data: recentGens, error: error2 } = await supabaseClient
        .from('image_generations')
        .select('*')
        .eq('status', 'processing')
        .order('created_at', { ascending: false })
        .limit(10);
      
      if (recentGens) {
        generation = recentGens.find(gen => {
          const response = gen.webhook_response;
          return response?.taskId === taskId || response?.kieJobId === taskId;
        });
        
        if (generation) {
          console.log('✅ Found generation via manual search:', generation.id);
        }
      }
      
      fetchError = error1 || error2;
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
          console.log('🔍 Checking result data:', JSON.stringify(dataToCheck, null, 2));
          
          // Try to find the image URL in outputs (for text-to-image)
          if (dataToCheck.outputs) {
            if (Array.isArray(dataToCheck.outputs) && dataToCheck.outputs.length > 0) {
              imageUrl = dataToCheck.outputs[0];
            } else if (typeof dataToCheck.outputs === 'object') {
              imageUrl = dataToCheck.outputs.image_url || dataToCheck.outputs.url || dataToCheck.outputs[0];
            }
          }
          
          // Check top-level fields (common in both models)
          if (!imageUrl) {
            imageUrl = dataToCheck.image_url || dataToCheck.url || dataToCheck.output || dataToCheck.image;
          }
          
          // For nano-banana-edit, check if there's a direct URL in result
          if (!imageUrl && Array.isArray(dataToCheck)) {
            imageUrl = dataToCheck[0];
          }
        }
        
        console.log('🔍 Extracted image URL:', imageUrl);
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
