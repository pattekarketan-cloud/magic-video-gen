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

    const { taskId, state, code, resultJson } = payload;

    if (!taskId) {
      console.error('❌ No taskId in callback payload');
      return new Response(
        JSON.stringify({ error: 'taskId is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Find the generation record by taskId using JSONB query
    const { data: generations, error: fetchError } = await supabaseClient
      .from('image_generations')
      .select('*')
      .or(`webhook_response->taskId.eq.${taskId},webhook_response->kieJobId.eq.${taskId}`)
      .order('created_at', { ascending: false })
      .limit(1);
    
    const generation = generations?.[0];

    if (fetchError || !generation) {
      console.error('❌ Generation not found for taskId:', taskId, fetchError);
      return new Response(
        JSON.stringify({ error: 'Generation not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('✅ Found generation:', generation.id);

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
      
      // Extract image URL from resultJson
      let imageUrl = null;
      
      try {
        if (resultJson && resultJson.outputs) {
          // Try to find the image URL in outputs
          if (Array.isArray(resultJson.outputs) && resultJson.outputs.length > 0) {
            imageUrl = resultJson.outputs[0];
          } else if (typeof resultJson.outputs === 'object') {
            imageUrl = resultJson.outputs.image_url || resultJson.outputs.url || resultJson.outputs[0];
          }
        }
        
        // Also check top-level fields
        if (!imageUrl && resultJson) {
          imageUrl = resultJson.image_url || resultJson.url || resultJson.output;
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
