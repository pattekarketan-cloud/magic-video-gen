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
      imageUrl, 
      aspectRatio,
      userId
    } = await req.json();

    console.log('🎬 Kie AI video generation request:', { generationId, mode, aspectRatio });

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
            aspect_ratio: kieAspectRatio
          }
        })
      });

      const result = await response.json();
      console.log('✅ Kie AI text-to-video response:', result);

      const taskId = result.data?.taskId;
      if (!taskId) {
        throw new Error(`Failed to create kie.ai task: ${result.msg || 'Unknown error'}`);
      }

      // Store job ID in database
      await supabaseClient
        .from('video_generations')
        .update({ 
          webhook_response: { 
            kieJobId: taskId,
            mode: 'text-to-video',
            aspectRatio 
          } 
        })
        .eq('id', generationId);

      return new Response(
        JSON.stringify({ success: true, jobId: taskId }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );

    } else if (mode === 'image-to-video') {
      // Direct image-to-video generation using user's uploaded image
      console.log('🖼️ Starting image-to-video generation with user image');
      
      // Extract bucket and path from imageUrl
      console.log('📥 Downloading image from Supabase storage:', imageUrl);
      const urlParts = imageUrl.split('/storage/v1/object/public/');
      if (urlParts.length !== 2) {
        throw new Error('Invalid Supabase storage URL format');
      }
      
      const [bucketAndPath] = urlParts[1].split('/');
      const pathParts = urlParts[1].split('/');
      const bucket = pathParts[0];
      const filePath = pathParts.slice(1).join('/');
      
      console.log('🪣 Bucket:', bucket, 'Path:', filePath);
      
      // Download from private storage using service role
      const { data: fileData, error: downloadError } = await supabaseClient
        .storage
        .from(bucket)
        .download(filePath);
      
      if (downloadError || !fileData) {
        console.error('❌ Failed to download image:', downloadError);
        throw new Error(`Failed to download image: ${downloadError?.message || 'Unknown error'}`);
      }
      
      // Convert blob to base64
      const imageBuffer = await fileData.arrayBuffer();
      const base64Image = btoa(String.fromCharCode(...new Uint8Array(imageBuffer)));
      const mimeType = fileData.type || 'image/jpeg';
      const base64DataUrl = `data:${mimeType};base64,${base64Image}`;
      
      console.log('✅ Image converted to base64, size:', base64Image.length, 'bytes');
      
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
            image_urls: [base64DataUrl],
            aspect_ratio: kieAspectRatio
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
            imageUrl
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
