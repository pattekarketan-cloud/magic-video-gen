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
      Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    );

    const { 
      generationId, 
      mode, // 'text-to-video' or 'image-to-video'
      prompt, 
      imageUrl, 
      aspectRatio,
      userId
    } = await req.json();

    console.log('🎬 Kie AI video generation request:', { generationId, mode, aspectRatio });

    // Get callback URL
    const callBackUrl = `https://tfotndzuhrdwpgwtspma.supabase.co/functions/v1/kie-ai-callback`;

    if (mode === 'text-to-video') {
      // Direct text-to-video generation
      console.log('📝 Starting text-to-video generation');
      
      const response = await fetch(`${KIE_API_BASE}/createTask`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${KIE_API_KEY}`
        },
        body: JSON.stringify({
          model: "sora-2-text-to-video",
          callBackUrl,
          input: {
            prompt,
            aspect_ratio: aspectRatio
          }
        })
      });

      const result = await response.json();
      console.log('✅ Kie AI text-to-video response:', result);

      if (!result.jobId) {
        throw new Error('Failed to create kie.ai task');
      }

      // Store job ID in database
      await supabaseClient
        .from('video_generations')
        .update({ 
          webhook_response: { 
            kieJobId: result.jobId,
            mode: 'text-to-video',
            aspectRatio 
          } 
        })
        .eq('id', generationId);

      return new Response(
        JSON.stringify({ success: true, jobId: result.jobId }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );

    } else if (mode === 'image-to-video') {
      // Two-step process: image edit -> video generation
      console.log('🖼️ Starting image-to-video generation (step 1: image edit)');

      // Step 1: Edit image with nano-banana
      const imageEditResponse = await fetch(`${KIE_API_BASE}/createTask`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${KIE_API_KEY}`
        },
        body: JSON.stringify({
          model: "google/nano-banana-edit",
          callBackUrl,
          input: {
            prompt,
            image_urls: [imageUrl],
            output_format: "png",
            image_size: "1:1"
          }
        })
      });

      const imageEditResult = await imageEditResponse.json();
      console.log('✅ Kie AI image edit response:', imageEditResult);

      if (!imageEditResult.jobId) {
        throw new Error('Failed to create image edit task');
      }

      // Store job ID in database for tracking
      await supabaseClient
        .from('video_generations')
        .update({ 
          webhook_response: { 
            kieJobId: imageEditResult.jobId,
            mode: 'image-to-video',
            step: 'image-edit',
            aspectRatio,
            originalPrompt: prompt
          } 
        })
        .eq('id', generationId);

      return new Response(
        JSON.stringify({ success: true, jobId: imageEditResult.jobId, step: 'image-edit' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    throw new Error('Invalid mode specified');

  } catch (error) {
    console.error('❌ Kie AI video generation error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
