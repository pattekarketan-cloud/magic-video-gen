import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SHOTSTACK_API_KEY = Deno.env.get('SHOTSTACK_API_KEY');
const SHOTSTACK_API_BASE = 'https://api.shotstack.io/v1';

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

    if (!SHOTSTACK_API_KEY) {
      throw new Error('SHOTSTACK_API_KEY is not configured');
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

    // Create Shotstack timeline to merge videos
    const timeline = {
      timeline: {
        background: '#000000',
        tracks: [
          {
            clips: [
              {
                asset: {
                  type: 'video',
                  src: videoUrl1
                },
                start: 0,
                length: 15
              },
              {
                asset: {
                  type: 'video',
                  src: videoUrl2
                },
                start: 15,
                length: 15
              }
            ]
          }
        ]
      },
      output: {
        format: 'mp4',
        size: {
          width,
          height
        }
      }
    };

    console.log('📤 Sending to Shotstack:', JSON.stringify(timeline, null, 2));

    // Submit render job to Shotstack
    const renderResponse = await fetch(`${SHOTSTACK_API_BASE}/render`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': SHOTSTACK_API_KEY
      },
      body: JSON.stringify(timeline)
    });

    const renderResult = await renderResponse.json();
    console.log('✅ Shotstack render response:', renderResult);

    if (!renderResult.success || !renderResult.response?.id) {
      throw new Error(`Shotstack render failed: ${renderResult.message || 'Unknown error'}`);
    }

    const renderId = renderResult.response.id;

    // Store the render ID in the generation record
    await supabaseClient
      .from('video_generations')
      .update({
        webhook_response: {
          shotstackRenderId: renderId,
          mergeStatus: 'processing',
          clip1Url: videoUrl1,
          clip2Url: videoUrl2
        }
      })
      .eq('id', generationId);

    // Start polling for completion in background
    EdgeRuntime.waitUntil(pollShotstackRender(supabaseClient, generationId, renderId));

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

async function pollShotstackRender(supabaseClient: any, generationId: string, renderId: string) {
  const maxAttempts = 60; // 5 minutes max (5 seconds * 60)
  let attempts = 0;

  while (attempts < maxAttempts) {
    await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
    attempts++;

    try {
      const statusResponse = await fetch(`${SHOTSTACK_API_BASE}/render/${renderId}`, {
        method: 'GET',
        headers: {
          'x-api-key': SHOTSTACK_API_KEY!
        }
      });

      const statusResult = await statusResponse.json();
      console.log(`📊 Shotstack poll ${attempts}:`, statusResult.response?.status);

      const status = statusResult.response?.status;

      if (status === 'done') {
        const mergedVideoUrl = statusResult.response?.url;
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
        console.error('❌ Shotstack render failed');
        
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
  console.error('❌ Shotstack render timeout');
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
