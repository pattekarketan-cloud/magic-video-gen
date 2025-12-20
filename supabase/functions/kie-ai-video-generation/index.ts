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

    const { 
      generationId, 
      mode, // 'text-to-video' or 'image-to-video'
      prompt, 
      prompts, // Array of 5 prompts for 25sec storyboard
      imageUrl, 
      aspectRatio,
      userId,
      duration, // Video duration for credit tracking
      clipNumber // For 30-sec videos: 1 or 2
    } = await req.json();

    console.log('🎬 Kie AI video generation request:', { generationId, mode, aspectRatio, duration, clipNumber });

    // Check if this is a 25sec storyboard request
    const is25secStoryboard = duration === '25sec' && prompts && Array.isArray(prompts) && prompts.length === 5;

    // Convert aspect ratio format from "9:16" to "portrait", "16:9" to "landscape", "1:1" to "square"
    let kieAspectRatio = 'portrait'; // default
    if (aspectRatio === '16:9') {
      kieAspectRatio = 'landscape';
    } else if (aspectRatio === '9:16') {
      kieAspectRatio = 'portrait';
    } else if (aspectRatio === '1:1') {
      kieAspectRatio = 'square';
    }

    console.log('🔄 Converted aspect ratio:', { from: aspectRatio, to: kieAspectRatio });

    // Get callback URL
    const callBackUrl = `https://tfotndzuhrdwpgwtspma.supabase.co/functions/v1/kie-ai-callback`;

    if (is25secStoryboard) {
      // 25-second storyboard with sora-2-pro-storyboard model (works for text-to-video)
      console.log('📝 Starting 25sec storyboard generation with 5 prompts for', mode);
      console.log('📋 Prompts received:', prompts);
      
      // Validate prompts array
      if (!prompts || !Array.isArray(prompts) || prompts.length !== 5) {
        throw new Error(`Invalid prompts array. Expected array of 5 prompts, got: ${JSON.stringify(prompts)}`);
      }
      
      // Ensure all prompts are non-empty strings
      const validPrompts = prompts.every((p: any) => typeof p === 'string' && p.trim().length > 0);
      if (!validPrompts) {
        throw new Error(`All 5 prompts must be non-empty strings. Received: ${JSON.stringify(prompts)}`);
      }
      
      // Build the input payload based on mode
      // For 25sec storyboard, we use n_frames = "25" (25 seconds)
      const inputPayload: any = {
        prompts: prompts.map((p: string) => p.trim()), // Ensure trimmed prompts
        aspect_ratio: kieAspectRatio,
        n_frames: "25" // Required for sora-2-pro-storyboard model
      };

      // For image-to-video mode with storyboard, we need to provide the image
      if (mode === 'image-to-video' && imageUrl) {
        console.log('🖼️ Processing image-to-video storyboard with image:', imageUrl);
        
        // Extract bucket and path from imageUrl
        const url = new URL(imageUrl);
        const pathMatch = url.pathname.match(/\/storage\/v1\/object\/public\/([^\/]+)\/(.+)/);
        
        if (!pathMatch) {
          throw new Error('Invalid Supabase storage URL format');
        }
        
        const bucket = pathMatch[1];
        const filePath = pathMatch[2];
        
        // Create a signed URL
        const { data: signedUrlData, error: signedUrlError } = await supabaseClient
          .storage
          .from(bucket)
          .createSignedUrl(filePath, 3600);
        
        if (signedUrlError || !signedUrlData) {
          throw new Error(`Failed to create signed URL: ${signedUrlError?.message || 'Unknown error'}`);
        }
        
        inputPayload.image_urls = [signedUrlData.signedUrl];
        console.log('✅ Added image URL to storyboard payload');
      }
      
      const requestPayload = {
        model: "sora-2-pro-storyboard",
        callBackUrl,
        input: inputPayload
      };
      
      console.log('📤 Sending to Kie AI:', JSON.stringify(requestPayload, null, 2));
      
      const response = await fetch(`${KIE_API_BASE}/createTask`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${KIE_API_KEY}`
        },
        body: JSON.stringify(requestPayload)
      });

      const result = await response.json();
      console.log('✅ Kie AI 25sec storyboard response:', result);

      const taskId = result.data?.taskId;
      if (!taskId) {
        throw new Error(`Failed to create kie.ai storyboard task: ${result.msg || 'Unknown error'}`);
      }

      // Store job ID in database
      await supabaseClient
        .from('video_generations')
        .update({ 
          webhook_response: { 
            kieJobId: taskId,
            mode: '25sec-storyboard',
            prompts,
            duration
          } 
        })
        .eq('id', generationId);

      return new Response(
        JSON.stringify({ success: true, jobId: taskId }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );

    } else if (mode === 'text-to-video') {
      // Direct text-to-video generation
      console.log('📝 Starting text-to-video generation');
      
      // Determine n_frames based on duration
      const nFrames = duration === '15sec' ? '15' : '10';
      console.log('🎞️ n_frames:', nFrames);
      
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
            aspect_ratio: kieAspectRatio,
            n_frames: nFrames
          }
        })
      });

      const result = await response.json();
      console.log('✅ Kie AI text-to-video response:', result);

      const taskId = result.data?.taskId;
      if (!taskId) {
        throw new Error(`Failed to create kie.ai task: ${result.msg || 'Unknown error'}`);
      }

      // Store job ID in database - handle clip-specific storage for 30-sec videos
      if (clipNumber) {
        // Get existing webhook data for 30-sec merge
        const { data: existingGen } = await supabaseClient
          .from('video_generations')
          .select('webhook_response')
          .eq('id', generationId)
          .single();

        const existingData = existingGen?.webhook_response || {};
        
        await supabaseClient
          .from('video_generations')
          .update({ 
            webhook_response: { 
              ...existingData,
              [`clip${clipNumber}JobId`]: taskId,
              [`clip${clipNumber}Status`]: 'processing'
            } 
          })
          .eq('id', generationId);
      } else {
        await supabaseClient
          .from('video_generations')
          .update({ 
            webhook_response: { 
              kieJobId: taskId,
              mode: 'text-to-video',
              aspectRatio,
              duration
            } 
          })
          .eq('id', generationId);
      }

      return new Response(
        JSON.stringify({ success: true, jobId: taskId }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );

    } else if (mode === 'image-to-video') {
      // Direct image-to-video generation using user's uploaded image
      console.log('🖼️ Starting image-to-video generation with user image');
      
      // Extract bucket and path from imageUrl
      console.log('📥 Processing image from Supabase storage:', imageUrl);
      
      // Parse the URL to get bucket and file path
      let bucket: string;
      let filePath: string;
      
      try {
        const url = new URL(imageUrl);
        const pathMatch = url.pathname.match(/\/storage\/v1\/object\/public\/([^\/]+)\/(.+)/);
        
        if (!pathMatch) {
          throw new Error('Invalid Supabase storage URL format');
        }
        
        bucket = pathMatch[1];
        filePath = pathMatch[2];
        
        console.log('🪣 Bucket:', bucket, 'Path:', filePath);
      } catch (error) {
        console.error('❌ Failed to parse image URL:', error);
        throw new Error(`Invalid image URL: ${error.message}`);
      }
      
      // Create a signed URL that Kie.ai can access (valid for 1 hour)
      const { data: signedUrlData, error: signedUrlError } = await supabaseClient
        .storage
        .from(bucket)
        .createSignedUrl(filePath, 3600); // 1 hour expiry
      
      if (signedUrlError || !signedUrlData) {
        console.error('❌ Failed to create signed URL:', signedUrlError);
        throw new Error(`Failed to create signed URL: ${signedUrlError?.message || 'Unknown error'}`);
      }
      
      const publicImageUrl = signedUrlData.signedUrl;
      console.log('✅ Created signed URL for image access');
      
      // Determine n_frames based on duration
      const nFrames = duration === '15sec' ? '15' : '10';
      console.log('🎞️ n_frames:', nFrames);
      
      const response = await fetch(`${KIE_API_BASE}/createTask`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${KIE_API_KEY}`
        },
        body: JSON.stringify({
          model: "sora-2-image-to-video",
          callBackUrl,
          input: {
            prompt,
            image_urls: [publicImageUrl],
            aspect_ratio: kieAspectRatio,
            n_frames: nFrames
          }
        })
      });

      const result = await response.json();
      console.log('✅ Kie AI image-to-video response:', result);

      const taskId = result.data?.taskId;
      if (!taskId) {
        throw new Error(`Failed to create kie.ai image-to-video task: ${result.msg || 'Unknown error'}`);
      }

      // Store job ID in database
      await supabaseClient
        .from('video_generations')
        .update({ 
          webhook_response: { 
            kieJobId: taskId,
            mode: 'image-to-video',
            aspectRatio,
            imageUrl,
            duration
          } 
        })
        .eq('id', generationId);

      return new Response(
        JSON.stringify({ success: true, jobId: taskId }),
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
