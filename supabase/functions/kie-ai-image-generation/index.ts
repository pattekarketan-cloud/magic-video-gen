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
      mode, // 'text-to-image' or 'image-to-image'
      generationType, // 'image' or 'thumbnail'
      prompt, 
      imageUrl, 
      aspectRatio,
      userId
    } = await req.json();

    console.log('🎨 Kie AI image generation request:', { generationId, mode, generationType, aspectRatio });

    // Get callback URL
    const callBackUrl = `https://tfotndzuhrdwpgwtspma.supabase.co/functions/v1/kie-ai-image-callback`;

    if (mode === 'text-to-image') {
      console.log('📝 Starting text-to-image generation');
      console.log('📤 Request details:', { aspectRatio, prompt: prompt.substring(0, 50) + '...' });
      
      // Convert aspect ratio to width and height
      let width = 1024, height = 1024;
      switch(aspectRatio) {
        case '16:9':
          width = 1024;
          height = 576;
          break;
        case '9:16':
          width = 576;
          height = 1024;
          break;
        case '3:4':
          width = 768;
          height = 1024;
          break;
        case '4:3':
          width = 1024;
          height = 768;
          break;
        case '1:1':
        default:
          width = 1024;
          height = 1024;
      }
      
      console.log(`📐 Using dimensions: ${width}x${height} for aspect ratio ${aspectRatio}`);
      
      // Add aspect ratio description to prompt to force correct orientation
      const aspectRatioDesc = {
        '1:1': 'square 1:1 aspect ratio',
        '16:9': 'landscape 16:9 aspect ratio (wide horizontal image)',
        '9:16': 'portrait 9:16 aspect ratio (tall vertical image)',
        '3:4': 'portrait 3:4 aspect ratio (tall vertical image)',
        '4:3': 'landscape 4:3 aspect ratio (wide horizontal image)'
      }[aspectRatio] || aspectRatio;
      
      const enhancedPrompt = `[${aspectRatioDesc}] ${prompt}`;
      console.log('📝 Enhanced prompt with aspect ratio:', enhancedPrompt.substring(0, 100) + '...');
      
      const requestPayload = {
        model: "bytedance/seedream-v4-text-to-image",
        callBackUrl,
        input: {
          prompt: enhancedPrompt,
          width,
          height
        }
      };
      
      console.log('📤 Sending to Kie.ai:', JSON.stringify(requestPayload, null, 2));
      
      const response = await fetch(`${KIE_API_BASE}/createTask`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${KIE_API_KEY}`
        },
        body: JSON.stringify({
          model: "bytedance/seedream-v4-text-to-image",
          callBackUrl,
          input: {
            prompt: enhancedPrompt,
            width,
            height
          }
        })
      });

      const result = await response.json();
      console.log('✅ Kie AI text-to-image response:', JSON.stringify(result, null, 2));

      if (!response.ok) {
        console.error('❌ Kie.ai API error:', result);
        throw new Error(`Kie.ai API error: ${result.msg || result.message || 'Unknown error'}`);
      }

      const taskId = result.data?.taskId;
      if (!taskId) {
        throw new Error(`Failed to create kie.ai task: ${result.msg || 'Unknown error'}`);
      }

      // Store job ID in database - use taskId as key for easier querying
      await supabaseClient
        .from('image_generations')
        .update({ 
          status: 'processing',
          webhook_response: { 
            taskId: taskId,
            kieJobId: taskId,
            mode: 'text-to-image',
            generationType,
            aspectRatio,
            width,
            height
          } 
        })
        .eq('id', generationId);

      return new Response(
        JSON.stringify({ success: true, jobId: taskId }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );

    } else if (mode === 'image-to-image') {
      // Image-to-image generation using google/nano-banana-edit
      console.log('🖼️ Starting image-to-image generation');
      
      if (!imageUrl) {
        throw new Error('Image URL is required for image-to-image generation');
      }
      
      // Get the image from storage and create signed URL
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
        
        // Update status to failed immediately
        await supabaseClient
          .from('image_generations')
          .update({ status: 'failed' })
          .eq('id', generationId);
          
        throw new Error(`Invalid image URL: ${error.message}`);
      }
      
      // Create a signed URL that Kie.ai can access (valid for 1 hour)
      const { data: signedUrlData, error: signedUrlError } = await supabaseClient
        .storage
        .from(bucket)
        .createSignedUrl(filePath, 3600);
      
      if (signedUrlError || !signedUrlData) {
        console.error('❌ Failed to create signed URL:', signedUrlError);
        
        // Update status to failed immediately
        await supabaseClient
          .from('image_generations')
          .update({ status: 'failed' })
          .eq('id', generationId);
          
        throw new Error(`Failed to create signed URL: ${signedUrlError?.message || 'Unknown error'}`);
      }
      
      const publicImageUrl = signedUrlData.signedUrl;
      console.log('✅ Created signed URL for image access');
      
      // Build prompt with aspect ratio information
      let enhancedPrompt = prompt;
      
      // Add aspect ratio to prompt for proper image generation
      const aspectRatioDesc = {
        '1:1': 'square (1:1)',
        '16:9': 'landscape 16:9',
        '9:16': 'portrait 9:16',
        '3:4': 'portrait 3:4',
        '4:3': 'landscape 4:3'
      }[aspectRatio] || aspectRatio;
      
      if (generationType === 'thumbnail') {
        enhancedPrompt = `Create a YouTube thumbnail in 16:9 aspect ratio. Analyze the provided image and intelligently decide whether to use it as: an author/person image (if it contains a face/person), a background element (if it's a scenic/background image), or incorporate it as a section within the thumbnail design (if it's an object/element). ${prompt}`;
      } else {
        // For regular image-to-image, specify aspect ratio in prompt
        enhancedPrompt = `Generate an image in ${aspectRatioDesc} aspect ratio. ${prompt}`;
      }
      
      console.log('📝 Enhanced prompt:', enhancedPrompt.substring(0, 100) + '...');
      
      const apiPayload = {
        model: "google/nano-banana-edit",
        callBackUrl,
        input: {
          prompt: enhancedPrompt,
          image_urls: [publicImageUrl]  // Changed from image_url to image_urls array
        }
      };
      
      console.log('📤 Sending to Kie.ai:', JSON.stringify(apiPayload, null, 2));
      
      const response = await fetch(`${KIE_API_BASE}/createTask`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${KIE_API_KEY}`
        },
        body: JSON.stringify(apiPayload)
      });

      const result = await response.json();
      console.log('✅ Kie AI image-to-image response:', JSON.stringify(result, null, 2));

      const taskId = result.data?.taskId;
      if (!taskId) {
        console.error('❌ No taskId in Kie.ai response:', result);
        
        // Update status to failed
        await supabaseClient
          .from('image_generations')
          .update({ status: 'failed' })
          .eq('id', generationId);
          
        throw new Error(`Failed to create kie.ai image-to-image task: ${result.msg || result.message || 'Unknown error'}`);
      }

      console.log(`✅ Got taskId: ${taskId}, updating database...`);

      // Store job ID in database - use taskId as key for easier querying
      const { error: updateError } = await supabaseClient
        .from('image_generations')
        .update({ 
          status: 'processing',
          webhook_response: { 
            taskId: taskId,
            kieJobId: taskId,
            mode: 'image-to-image',
            generationType,
            aspectRatio,
            inputImageUrl: imageUrl
          } 
        })
        .eq('id', generationId);
        
      if (updateError) {
        console.error('❌ Failed to update database:', updateError);
        throw updateError;
      }
      
      console.log('✅ Database updated successfully');

      return new Response(
        JSON.stringify({ success: true, jobId: taskId }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    throw new Error('Invalid mode specified');

  } catch (error) {
    console.error('❌ Kie AI image generation error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
