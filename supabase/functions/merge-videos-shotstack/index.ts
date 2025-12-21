import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const CREATOMATE_API_KEY = Deno.env.get('CREATOMATE_API_KEY');

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { generationId, videoUrl1, videoUrl2, aspectRatio } = await req.json();

    console.log('🔗 Merging videos for generation:', generationId);
    console.log('📹 Video 1:', videoUrl1);
    console.log('📹 Video 2:', videoUrl2);

    if (!CREATOMATE_API_KEY) {
      throw new Error('CREATOMATE_API_KEY is not configured');
    }

    if (!videoUrl1 || !videoUrl2) {
      throw new Error('Both video URLs are required');
    }

    // Determine output dimensions based on aspect ratio
    let width = 1280;
    let height = 720;
    if (aspectRatio === '9:16') {
      width = 720;
      height = 1280;
    }

    // Create Creatomate render request to concatenate videos
    const renderPayload = {
      output_format: 'mp4',
      width,
      height,
      elements: [
        {
          type: 'video',
          source: videoUrl1,
          duration: null, // auto-detect
          time: 0
        },
        {
          type: 'video', 
          source: videoUrl2,
          duration: null, // auto-detect
          time: 'end' // Start after first video ends
        }
      ]
    };

    console.log('📤 Sending to Creatomate:', JSON.stringify(renderPayload, null, 2));

    // Submit render job to Creatomate
    const renderResponse = await fetch('https://api.creatomate.com/v1/renders', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${CREATOMATE_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(renderPayload)
    });

    const renderResult = await renderResponse.json();
    console.log('✅ Creatomate render response:', renderResult);

    if (!renderResponse.ok) {
      throw new Error(`Creatomate render failed: ${renderResult.message || JSON.stringify(renderResult)}`);
    }

    // Creatomate returns an array of renders
    const render = Array.isArray(renderResult) ? renderResult[0] : renderResult;
    const renderId = render.id;

    if (!renderId) {
      throw new Error('No render ID returned from Creatomate');
    }

    // Store the render ID in the generation record
    await supabaseClient
      .from('video_generations')
      .update({
        webhook_response: {
          creatomateRenderId: renderId,
          mergeStatus: 'processing',
          clip1Url: videoUrl1,
          clip2Url: videoUrl2
        }
      })
      .eq('id', generationId);

    // Start polling for completion in background
    EdgeRuntime.waitUntil(pollCreatomateRender(supabaseClient, generationId, renderId));

    return new Response(
      JSON.stringify({ success: true, renderId }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('❌ Merge videos error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function pollCreatomateRender(supabaseClient: any, generationId: string, renderId: string) {
  const maxAttempts = 60; // 5 minutes max (5 seconds * 60)
  let attempts = 0;

  while (attempts < maxAttempts) {
    await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
    attempts++;

    try {
      const statusResponse = await fetch(`https://api.creatomate.com/v1/renders/${renderId}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${CREATOMATE_API_KEY!}`
        }
      });

      const statusResult = await statusResponse.json();
      console.log(`📊 Creatomate poll ${attempts}:`, statusResult.status);

      const status = statusResult.status;

      if (status === 'succeeded') {
        const mergedVideoUrl = statusResult.url;
        console.log('✅ Merged video ready:', mergedVideoUrl);

        await supabaseClient
          .from('video_generations')
          .update({
            status: 'completed',
            video_url: mergedVideoUrl
          })
          .eq('id', generationId);

        return;
      }

      if (status === 'failed') {
        console.error('❌ Creatomate render failed:', statusResult.error_message);
        
        // Get generation to refund
        const { data: gen } = await supabaseClient
          .from('video_generations')
          .select('user_id')
          .eq('id', generationId)
          .single();

        if (gen) {
          await supabaseClient
            .from('video_generations')
            .update({ status: 'failed' })
            .eq('id', generationId);

          // Refund 100 credits for 30-sec video
          await supabaseClient.rpc('update_user_credits', {
            p_user_id: gen.user_id,
            p_amount: 100,
            p_type: 'purchase',
            p_description: 'Refund for failed 30-sec video merge'
          });
        }
        return;
      }
    } catch (error) {
      console.error('❌ Poll error:', error);
    }
  }

  // Timeout - mark as failed
  console.error('❌ Creatomate render timeout');
  const { data: gen } = await supabaseClient
    .from('video_generations')
    .select('user_id')
    .eq('id', generationId)
    .single();

  if (gen) {
    await supabaseClient
      .from('video_generations')
      .update({ status: 'failed' })
      .eq('id', generationId);

    await supabaseClient.rpc('update_user_credits', {
      p_user_id: gen.user_id,
      p_amount: 100,
      p_type: 'purchase',
      p_description: 'Refund for timeout 30-sec video merge'
    });
  }
}
