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

    const KLING_AI_ACCESS_KEY = Deno.env.get('KLING_AI_ACCESS_KEY');
    const KLING_AI_SECRET_KEY = Deno.env.get('KLING_AI_SECRET_KEY');
    if (!KLING_AI_ACCESS_KEY || !KLING_AI_SECRET_KEY) {
      throw new Error('KLING_AI_ACCESS_KEY or KLING_AI_SECRET_KEY not configured');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Update status to processing
    await supabase
      .from('image_generations')
      .update({ status: 'processing' })
      .eq('id', generationId);

    // Call Kling AI Virtual Try-On API
    const klingResponse = await fetch('https://api.klingai.com/v1/model/virtualTryOn', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${KLING_AI_ACCESS_KEY}`,
      },
      body: JSON.stringify({
        modelImageUrl: modelImageUrl,
        productImageUrl: garmentImageUrl,
        prompt: garmentDescription || 'Virtual try-on of clothing item',
        outputFormat: 'image',
        resolution: '1024x1024',
      }),
    });

    const klingData = await klingResponse.json();
    console.log('Kling AI API response:', klingData);

    if (!klingResponse.ok) {
      console.error('Kling AI API error:', klingData);
      await supabase
        .from('image_generations')
        .update({ 
          status: 'failed',
          error_message: klingData.message || 'API request failed'
        })
        .eq('id', generationId);

      return new Response(
        JSON.stringify({ 
          success: false, 
          error: klingData.message || 'Failed to generate virtual try-on' 
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
      );
    }

    // Store the task ID and update status
    const taskId = klingData.data?.task_id || klingData.task_id;
    
    await supabase
      .from('image_generations')
      .update({ 
        status: 'processing',
        webhook_response: klingData
      })
      .eq('id', generationId);

    console.log('Virtual try-on task created:', taskId);

    // Start background polling using EdgeRuntime.waitUntil to ensure it completes
    const pollTask = async () => {
      const maxPolls = 60; // 5 minutes max
      const pollInterval = 5000; // 5 seconds

      for (let i = 0; i < maxPolls; i++) {
        await new Promise(resolve => setTimeout(resolve, pollInterval));

        try {
          const statusResponse = await fetch(`https://api.klingai.com/v1/model/virtualTryOn/result?task_id=${taskId}`, {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${KLING_AI_ACCESS_KEY}`,
            },
          });

          const statusData = await statusResponse.json();
          console.log(`Poll ${i + 1} for task ${taskId}:`, statusData);

          // Check if task is completed
          if (statusData.data?.task_status === 'succeed' || statusData.data?.status === 'completed') {
            const resultImageUrl = statusData.data?.task_result?.images?.[0]?.url || statusData.data?.image_url;
            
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
          } else if (statusData.data?.task_status === 'failed' || statusData.data?.status === 'failed') {
            await supabase
              .from('image_generations')
              .update({ 
                status: 'failed',
                error_message: statusData.message || 'Generation failed',
                webhook_response: statusData
              })
              .eq('id', generationId);
            console.log('❌ Virtual try-on failed:', statusData.message);
            return;
          }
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

    console.log('🚀 Returning immediately, polling in background for task:', taskId);

    // Return immediately
    return new Response(
      JSON.stringify({ 
        success: true,
        taskId,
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
