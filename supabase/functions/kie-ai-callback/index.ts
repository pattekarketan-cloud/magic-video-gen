import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const KIE_API_KEY = "0c31ea2609f73c912469be82af989578";
const KIE_API_BASE = "https://api.kie.ai/api/v1/jobs";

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
    console.log('🔔 Kie AI callback received:', payload);

    const { code, data, msg } = payload;
    const taskId = data?.taskId;
    const state = data?.state;

    if (!taskId) {
      console.error('❌ No taskId in callback payload');
      return new Response(
        JSON.stringify({ error: 'Invalid payload' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Find the generation record by job ID
    const { data: generations, error: findError } = await supabaseClient
      .from('video_generations')
      .select('*')
      .contains('webhook_response', { kieJobId: taskId });

    if (findError || !generations || generations.length === 0) {
      console.error('❌ Generation not found for taskId:', taskId);
      return new Response(
        JSON.stringify({ error: 'Generation not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const generation = generations[0];
    const webhookData = generation.webhook_response as any;

    console.log('📊 Current generation state:', { 
      generationId: generation.id, 
      mode: webhookData.mode,
      state,
      code
    });

    if (state === 'fail' || code === 501) {
      // Handle failure - refund credits
      console.log('❌ Kie AI job failed:', taskId, 'Reason:', data?.failMsg);
      
      await supabaseClient
        .from('video_generations')
        .update({ status: 'failed' })
        .eq('id', generation.id);

      // Refund credits based on video duration
      // Determine credit amount from webhook_response or default to 3
      const duration = webhookData.duration || '10sec';
      const creditAmount = duration === '8sec' ? 10 :
                          duration === '10sec' ? 3 :
                          duration === '30sec' ? 9 : 15;
      
      await supabaseClient.rpc('update_user_credits', {
        p_user_id: generation.user_id,
        p_amount: creditAmount,
        p_type: 'purchase',
        p_description: `Refund for failed ${duration} video generation`
      });

      return new Response(
        JSON.stringify({ success: true, message: 'Credits refunded' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (state === 'success' && code === 200) {
      // Both text-to-video and image-to-video complete in single step
      console.log('✅ Video generation completed for mode:', webhookData.mode);
      
      // Parse resultJson to extract video URL
      let videoUrl = null;
      if (data?.resultJson) {
        try {
          const resultData = JSON.parse(data.resultJson);
          videoUrl = resultData.resultUrls?.[0];
        } catch (e) {
          console.error('❌ Failed to parse resultJson:', e);
        }
      }

      if (!videoUrl) {
        console.error('❌ No video URL found in result');
        await supabaseClient
          .from('video_generations')
          .update({ status: 'failed' })
          .eq('id', generation.id);

        // Refund credits based on video duration
        const duration = webhookData.duration || '10sec';
        const creditAmount = duration === '8sec' ? 10 :
                            duration === '10sec' ? 3 :
                            duration === '30sec' ? 9 : 15;
        
        await supabaseClient.rpc('update_user_credits', {
          p_user_id: generation.user_id,
          p_amount: creditAmount,
          p_type: 'purchase',
          p_description: `Refund for failed ${duration} video generation`
        });

        return new Response(
          JSON.stringify({ success: false, error: 'No video URL in result' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      console.log('📹 Video URL extracted:', videoUrl);
      
      await supabaseClient
        .from('video_generations')
        .update({ 
          status: 'completed',
          video_url: videoUrl
        })
        .eq('id', generation.id);
    }

    return new Response(
      JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('❌ Kie AI callback error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
