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

    const { jobId, status, result } = payload;

    // Find the generation record by job ID
    const { data: generations, error: findError } = await supabaseClient
      .from('video_generations')
      .select('*')
      .contains('webhook_response', { kieJobId: jobId });

    if (findError || !generations || generations.length === 0) {
      console.error('❌ Generation not found for job:', jobId);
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
      step: webhookData.step,
      status 
    });

    if (status === 'failed') {
      // Handle failure - refund credits
      console.log('❌ Kie AI job failed:', jobId);
      
      await supabaseClient
        .from('video_generations')
        .update({ status: 'failed' })
        .eq('id', generation.id);

      // Refund credits
      const creditAmount = 2; // 10sec video costs 2 credits
      await supabaseClient.rpc('increment_credits', {
        user_id: generation.user_id,
        amount: creditAmount
      });

      await supabaseClient
        .from('credit_transactions')
        .insert({
          user_id: generation.user_id,
          type: 'refund',
          amount: creditAmount,
          description: 'Refund for failed video generation (10 sec)'
        });

      return new Response(
        JSON.stringify({ success: true, message: 'Credits refunded' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (status === 'completed') {
      if (webhookData.mode === 'text-to-video') {
        // Direct text-to-video completed
        console.log('✅ Text-to-video generation completed');
        
        const videoUrl = result?.output?.video_url || result?.video_url;
        
        await supabaseClient
          .from('video_generations')
          .update({ 
            status: 'completed',
            video_url: videoUrl
          })
          .eq('id', generation.id);

      } else if (webhookData.mode === 'image-to-video') {
        if (webhookData.step === 'image-edit') {
          // Step 1 completed: image edited, now start video generation
          console.log('✅ Image edit completed, starting video generation');
          
          const editedImageUrl = result?.output?.image_url || result?.image_url;
          
          // Start video generation with edited image
          const videoResponse = await fetch(`${KIE_API_BASE}/createTask`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${KIE_API_KEY}`
            },
            body: JSON.stringify({
              model: "sora-2-image-to-video",
              callBackUrl: `https://tfotndzuhrdwpgwtspma.supabase.co/functions/v1/kie-ai-callback`,
              input: {
                prompt: webhookData.originalPrompt,
                image_urls: [editedImageUrl],
                aspect_ratio: webhookData.aspectRatio
              }
            })
          });

          const videoResult = await videoResponse.json();
          console.log('✅ Video generation started:', videoResult);

          // Update with new job ID and edited image URL
          await supabaseClient
            .from('video_generations')
            .update({ 
              webhook_response: { 
                ...webhookData,
                kieJobId: videoResult.jobId,
                step: 'video-generation',
                editedImageUrl
              },
              generated_image_url: editedImageUrl
            })
            .eq('id', generation.id);

        } else if (webhookData.step === 'video-generation') {
          // Step 2 completed: video generated
          console.log('✅ Video generation completed');
          
          const videoUrl = result?.output?.video_url || result?.video_url;
          
          await supabaseClient
            .from('video_generations')
            .update({ 
              status: 'completed',
              video_url: videoUrl
            })
            .eq('id', generation.id);
        }
      }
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
