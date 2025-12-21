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

    // Find the generation record by job ID - check both main kieJobId and clip job IDs
    let { data: generations, error: findError } = await supabaseClient
      .from('video_generations')
      .select('*')
      .contains('webhook_response', { kieJobId: taskId });

    // If not found, check for clip1 or clip2 job IDs
    let clipNumber = 0;
    if (!generations || generations.length === 0) {
      const { data: clip1Gens } = await supabaseClient
        .from('video_generations')
        .select('*')
        .contains('webhook_response', { clip1JobId: taskId });
      
      if (clip1Gens && clip1Gens.length > 0) {
        generations = clip1Gens;
        clipNumber = 1;
      }
    }

    if (!generations || generations.length === 0) {
      const { data: clip2Gens } = await supabaseClient
        .from('video_generations')
        .select('*')
        .contains('webhook_response', { clip2JobId: taskId });
      
      if (clip2Gens && clip2Gens.length > 0) {
        generations = clip2Gens;
        clipNumber = 2;
      }
    }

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
      code,
      clipNumber
    });

    // Handle failure
    if (state === 'fail' || code === 501) {
      console.log('❌ Kie AI job failed:', taskId, 'Reason:', data?.failMsg);
      
      await supabaseClient
        .from('video_generations')
        .update({ status: 'failed' })
        .eq('id', generation.id);

      // Refund credits based on mode
      let refundAmount = 50;
      if (webhookData.mode === '30sec-merge') {
        refundAmount = 100;
      } else {
        const duration = webhookData.duration || '10sec';
        refundAmount = duration === '8sec' ? 100 :
                       duration === '10sec' ? 30 :
                       duration === '15sec' ? 50 :
                       duration === '30sec' ? 90 : 150;
      }
      
      await supabaseClient.rpc('update_user_credits', {
        p_user_id: generation.user_id,
        p_amount: refundAmount,
        p_type: 'purchase',
        p_description: `Refund for failed video generation`
      });

      return new Response(
        JSON.stringify({ success: true, message: 'Credits refunded' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (state === 'success' && code === 200) {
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

        const refundAmount = webhookData.mode === '30sec-merge' ? 100 : 50;
        await supabaseClient.rpc('update_user_credits', {
          p_user_id: generation.user_id,
          p_amount: refundAmount,
          p_type: 'purchase',
          p_description: `Refund for failed video generation`
        });

        return new Response(
          JSON.stringify({ success: false, error: 'No video URL in result' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      console.log('📹 Video URL extracted:', videoUrl);

      // Handle 30-sec merge mode
      if (webhookData.mode === '30sec-merge' && clipNumber > 0) {
        console.log(`✅ Clip ${clipNumber} completed for 30-sec video`);

        // Update the specific clip status and URL
        const updateData: any = {
          [`clip${clipNumber}Status`]: 'completed',
          [`clip${clipNumber}Url`]: videoUrl
        };

        const newWebhookData = { ...webhookData, ...updateData };
        
        await supabaseClient
          .from('video_generations')
          .update({ webhook_response: newWebhookData })
          .eq('id', generation.id);

        // Check if both clips are now completed - IMPORTANT: Use the correct clip URLs based on clip number
        // clipNumber corresponds to which clip this callback is for (1 = first part, 2 = second part)
        const clip1Done = clipNumber === 1 ? true : (newWebhookData.clip1Status === 'completed');
        const clip2Done = clipNumber === 2 ? true : (newWebhookData.clip2Status === 'completed');
        
        // Get the correct URLs - ensure clip1Url is always the first part and clip2Url is always the second part
        const clip1Url = newWebhookData.clip1Url || (clipNumber === 1 ? videoUrl : webhookData.clip1Url);
        const clip2Url = newWebhookData.clip2Url || (clipNumber === 2 ? videoUrl : webhookData.clip2Url);

        console.log('📊 Clip status check:', { 
          currentClipNumber: clipNumber,
          clip1Done, 
          clip2Done, 
          clip1Url, 
          clip2Url,
          webhookDataClip1Url: webhookData.clip1Url,
          webhookDataClip2Url: webhookData.clip2Url
        });

        if (clip1Done && clip2Done && clip1Url && clip2Url) {
          console.log('🔗 Both clips ready, initiating merge...');
          
          // Update webhook data with merge status
          await supabaseClient
            .from('video_generations')
            .update({ 
              webhook_response: {
                ...newWebhookData,
                clip1Url,
                clip2Url,
                mergeStatus: 'initiating'
              }
            })
            .eq('id', generation.id);

          // Call the merge function
          try {
            const mergeResponse = await fetch(
              `${Deno.env.get('SUPABASE_URL')}/functions/v1/merge-videos-shotstack`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`
                },
                body: JSON.stringify({
                  generationId: generation.id,
                  videoUrl1: clip1Url,
                  videoUrl2: clip2Url,
                  aspectRatio: webhookData.aspectRatio
                })
              }
            );

            const mergeResult = await mergeResponse.json();
            console.log('🔗 Merge initiated:', mergeResult);

            if (!mergeResult.success) {
              throw new Error(mergeResult.error || 'Merge failed');
            }
          } catch (mergeError) {
            console.error('❌ Merge error:', mergeError);
            await supabaseClient
              .from('video_generations')
              .update({ status: 'failed' })
              .eq('id', generation.id);

            await supabaseClient.rpc('update_user_credits', {
              p_user_id: generation.user_id,
              p_amount: 100,
              p_type: 'purchase',
              p_description: 'Refund for failed 30-sec video merge'
            });
          }
        }

        return new Response(
          JSON.stringify({ success: true, message: `Clip ${clipNumber} completed` }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Standard single-video completion
      console.log('✅ Video generation completed for mode:', webhookData.mode);
      
      await supabaseClient
        .from('video_generations')
        .update({ 
          status: 'completed',
          video_url: videoUrl
        })
        .eq('id', generation.id);

      // Check if this video should be posted immediately
      if (generation.post_immediately && generation.post_to_social) {
        console.log('Post immediately flag detected, generating metadata and posting...');
        
        try {
          const metadataResponse = await fetch(
            `${Deno.env.get('SUPABASE_URL')}/functions/v1/generate-social-metadata`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`
              },
              body: JSON.stringify({ caption: generation.caption })
            }
          );

          if (metadataResponse.ok) {
            const metadata = await metadataResponse.json();
            console.log('Generated metadata:', metadata);

            await supabaseClient
              .from('video_generations')
              .update({
                title: metadata.title,
                description: metadata.description,
                tags: metadata.tags
              })
              .eq('id', generation.id);

            await fetch(
              `${Deno.env.get('SUPABASE_URL')}/functions/v1/post-to-social`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`
                },
                body: JSON.stringify({
                  videoId: generation.id,
                  title: metadata.title,
                  description: metadata.description,
                  tags: metadata.tags
                })
              }
            );

            console.log('Video posted to social media immediately');
          }
        } catch (postError) {
          console.error('Error in immediate posting:', postError);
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
