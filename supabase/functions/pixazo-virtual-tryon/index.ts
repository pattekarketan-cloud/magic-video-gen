import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { generationId, modelImageUrl, garmentImageUrl, garmentDescription, userId } = await req.json();
    
    console.log('Virtual try-on request:', { generationId, modelImageUrl, garmentImageUrl, garmentDescription, userId });

    const PIXAZO_API_KEY = Deno.env.get('PIXAZO_API_KEY');
    if (!PIXAZO_API_KEY) {
      throw new Error('PIXAZO_API_KEY not configured');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Update status to processing
    await supabase
      .from('image_generations')
      .update({ status: 'processing' })
      .eq('id', generationId);

    // Call Pixazo API
    const pixazoResponse = await fetch('https://gateway.pixazo.ai/virtual-tryon/v1/r-vton', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
        'Ocp-Apim-Subscription-Key': PIXAZO_API_KEY,
      },
      body: JSON.stringify({
        category: 'upper_body',
        garm_img: garmentImageUrl,
        human_img: modelImageUrl,
        crop: true,
        seed: 40,
        steps: 30,
        force_dc: false,
        mask_only: false,
        garment_des: garmentDescription || 'clothing item',
      }),
    });

    const pixazoData = await pixazoResponse.json();
    console.log('Pixazo API response:', pixazoData);

    if (!pixazoResponse.ok) {
      console.error('Pixazo API error:', pixazoData);
      await supabase
        .from('image_generations')
        .update({ 
          status: 'failed',
          error_message: pixazoData.message || 'API request failed'
        })
        .eq('id', generationId);

      return new Response(
        JSON.stringify({ 
          success: false, 
          error: pixazoData.message || 'Failed to generate virtual try-on' 
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
      );
    }

    // Store the task ID and update status
    const taskId = pixazoData.task_id || pixazoData.taskId;
    
    await supabase
      .from('image_generations')
      .update({ 
        status: 'processing',
        kie_ai_task_id: taskId
      })
      .eq('id', generationId);

    console.log('Virtual try-on task created:', taskId);

    // Start polling for completion
    const maxPolls = 60; // 5 minutes max
    const pollInterval = 5000; // 5 seconds

    for (let i = 0; i < maxPolls; i++) {
      await new Promise(resolve => setTimeout(resolve, pollInterval));

      const statusResponse = await fetch(`https://gateway.pixazo.ai/virtual-tryon/v1/task/${taskId}`, {
        headers: {
          'Ocp-Apim-Subscription-Key': PIXAZO_API_KEY,
        },
      });

      const statusData = await statusResponse.json();
      console.log(`Poll ${i + 1}:`, statusData);

      if (statusData.status === 'completed' || statusData.state === 'COMPLETED') {
        const resultImageUrl = statusData.result || statusData.output_url || statusData.image_url;
        
        if (resultImageUrl) {
          await supabase
            .from('image_generations')
            .update({ 
              status: 'completed',
              image_url: resultImageUrl
            })
            .eq('id', generationId);

          console.log('Virtual try-on completed:', resultImageUrl);
          
          return new Response(
            JSON.stringify({ 
              success: true, 
              imageUrl: resultImageUrl 
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      } else if (statusData.status === 'failed' || statusData.state === 'FAILED') {
        await supabase
          .from('image_generations')
          .update({ 
            status: 'failed',
            error_message: statusData.message || 'Generation failed'
          })
          .eq('id', generationId);

        return new Response(
          JSON.stringify({ 
            success: false, 
            error: statusData.message || 'Generation failed' 
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
        );
      }
    }

    // Timeout
    await supabase
      .from('image_generations')
      .update({ 
        status: 'failed',
        error_message: 'Generation timeout'
      })
      .eq('id', generationId);

    return new Response(
      JSON.stringify({ 
        success: false, 
        error: 'Generation timeout' 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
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
