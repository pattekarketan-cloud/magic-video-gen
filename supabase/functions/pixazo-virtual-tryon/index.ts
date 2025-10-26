import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { generationId, modelImageUrl, garmentImageUrl, garmentDescription, userId } = await req.json();
    
    console.log('Virtual try-on request:', { generationId, modelImageUrl, garmentImageUrl, garmentDescription, userId });

    const FAL_KEY = Deno.env.get('FAL_KEY');
    if (!FAL_KEY) {
      throw new Error('FAL_KEY not configured');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Extract file paths from the public URLs
    const extractPath = (url: string) => {
      const match = url.match(/\/storage\/v1\/object\/public\/ugc-video-inputs\/(.+)$/);
      return match ? match[1] : null;
    };

    const modelPath = extractPath(modelImageUrl);
    const garmentPath = extractPath(garmentImageUrl);

    if (!modelPath || !garmentPath) {
      throw new Error('Invalid image URLs provided');
    }

    console.log('Extracted paths:', { modelPath, garmentPath });

    // Create signed URLs (valid for 1 hour)
    const { data: modelSignedData, error: modelSignedError } = await supabase
      .storage
      .from('ugc-video-inputs')
      .createSignedUrl(modelPath, 3600);

    if (modelSignedError || !modelSignedData) {
      console.error('Model signed URL error:', modelSignedError);
      throw new Error('Failed to create signed URL for model image');
    }

    const { data: garmentSignedData, error: garmentSignedError } = await supabase
      .storage
      .from('ugc-video-inputs')
      .createSignedUrl(garmentPath, 3600);

    if (garmentSignedError || !garmentSignedData) {
      console.error('Garment signed URL error:', garmentSignedError);
      throw new Error('Failed to create signed URL for garment image');
    }

    const modelSignedUrl = modelSignedData.signedUrl;
    const garmentSignedUrl = garmentSignedData.signedUrl;

    console.log('Created signed URLs:', { 
      modelSignedUrl: modelSignedUrl.substring(0, 100) + '...', 
      garmentSignedUrl: garmentSignedUrl.substring(0, 100) + '...' 
    });

    // Update status to processing
    await supabase
      .from('image_generations')
      .update({ status: 'processing' })
      .eq('id', generationId);

    // Call fal.ai FASHN Virtual Try-On API with signed URLs
    const falResponse = await fetch('https://queue.fal.run/fal-ai/fashn/tryon/v1.5', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Key ${FAL_KEY}`,
      },
      body: JSON.stringify({
        model_image: modelSignedUrl,
        garment_image: garmentSignedUrl,
      }),
    });

    const falData = await falResponse.json();
    console.log('fal.ai API response:', falData);

    if (!falResponse.ok) {
      console.error('fal.ai API error:', falData);
      await supabase
        .from('image_generations')
        .update({ 
          status: 'failed',
          error_message: falData.error || falData.detail || 'API request failed'
        })
        .eq('id', generationId);

      return new Response(
        JSON.stringify({ 
          success: false, 
          error: falData.error || falData.detail || 'Failed to generate virtual try-on' 
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
      );
    }

    // Store the URLs from the API response
    const requestId = falData.request_id;
    const statusUrl = falData.status_url;
    const responseUrl = falData.response_url;
    
    await supabase
      .from('image_generations')
      .update({ 
        status: 'processing',
        webhook_response: falData
      })
      .eq('id', generationId);

    console.log('Virtual try-on task created:', requestId);
    console.log('Status URL:', statusUrl);
    console.log('Response URL:', responseUrl);

    // Start background polling using EdgeRuntime.waitUntil to ensure it completes
    const pollTask = async () => {
      const maxPolls = 60; // 5 minutes max
      const pollInterval = 5000; // 5 seconds

      for (let i = 0; i < maxPolls; i++) {
        await new Promise(resolve => setTimeout(resolve, pollInterval));

        try {
          const statusResponse = await fetch(statusUrl, {
            method: 'GET',
            headers: {
              'Authorization': `Key ${FAL_KEY}`,
            },
          });

          if (!statusResponse.ok) {
            console.error(`Status check failed: ${statusResponse.status} ${statusResponse.statusText}`);
            const errorText = await statusResponse.text();
            console.error('Error response:', errorText);
            continue;
          }

          const statusData = await statusResponse.json();
          console.log(`Poll ${i + 1} for request ${requestId}:`, statusData);

          // Check if task is completed
          if (statusData.status === 'COMPLETED') {
            console.log('Task completed, fetching result from response_url:', responseUrl);
            
            // Fetch the actual result from response_url
            const resultResponse = await fetch(responseUrl, {
              method: 'GET',
              headers: {
                'Authorization': `Key ${FAL_KEY}`,
              },
            });

            if (!resultResponse.ok) {
              const errorText = await resultResponse.text();
              console.error(`Result fetch failed: ${resultResponse.status}`, errorText);
              await supabase
                .from('image_generations')
                .update({ 
                  status: 'failed',
                  error_message: `Failed to fetch result: ${resultResponse.status} - ${errorText}`
                })
                .eq('id', generationId);
              return;
            }

            const resultData = await resultResponse.json();
            console.log('Result data from response URL:', JSON.stringify(resultData));
            const resultImageUrl = resultData.images?.[0]?.url;
            console.log('Extracted image URL:', resultImageUrl);
            
            if (resultImageUrl) {
              await supabase
                .from('image_generations')
                .update({ 
                  status: 'completed',
                  image_url: resultImageUrl,
                  webhook_response: statusData
                })
                .eq('id', generationId);

              console.log('✅ Virtual try-on completed:', resultImageUrl);
              return;
            }
          } else if (statusData.status === 'FAILED') {
            await supabase
              .from('image_generations')
              .update({ 
                status: 'failed',
                error_message: statusData.error || 'Generation failed',
                webhook_response: statusData
              })
              .eq('id', generationId);
            console.log('❌ Virtual try-on failed:', statusData.error);
            return;
          }
          // If status is IN_PROGRESS or IN_QUEUE, continue polling
        } catch (error) {
          console.error('Polling error:', error);
        }
      }

      // Timeout after all polls exhausted
      console.log('⏱️ Virtual try-on timed out after 5 minutes');
      await supabase
        .from('image_generations')
        .update({ 
          status: 'failed',
          error_message: 'Generation timeout - took longer than 5 minutes'
        })
        .eq('id', generationId);
    };

    // Use waitUntil to ensure background task completes even after response
    if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime.waitUntil) {
      EdgeRuntime.waitUntil(pollTask());
    } else {
      // Fallback: start the task anyway
      pollTask().catch(error => console.error('Background polling error:', error));
    }

    console.log('🚀 Returning immediately, polling in background for request:', requestId);

    // Return immediately
    return new Response(
      JSON.stringify({ 
        success: true,
        requestId,
        message: 'Virtual try-on started successfully'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in virtual try-on:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error.message 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
