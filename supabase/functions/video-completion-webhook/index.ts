import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  try {
    console.log('Video completion webhook called');
    
    // Parse the request body
    const formData = await req.formData();
    
    const userId = formData.get('user_id') as string;
    const generationId = formData.get('generation_id') as string;
    const videoFile = formData.get('video') as File;
    const imageUrl = formData.get('image') as string;
    
    console.log('Completion webhook data:', { userId, generationId, videoFileName: videoFile?.name, imageUrl });

    if (!userId || !generationId || !videoFile) {
      throw new Error('Missing required fields: user_id, generation_id, or video file');
    }

    // Upload video to Supabase Storage
    const fileName = `${generationId}_${Date.now()}.mp4`;
    const { data: uploadData, error: uploadError } = await supabaseClient.storage
      .from('videos')
      .upload(fileName, videoFile, {
        contentType: 'video/mp4',
        upsert: false
      });

    if (uploadError) {
      console.error('Error uploading video:', uploadError);
      throw uploadError;
    }

    console.log('Video uploaded successfully:', uploadData);

    // Get public URL for the uploaded video
    const { data: { publicUrl } } = supabaseClient.storage
      .from('videos')
      .getPublicUrl(fileName);

    console.log('Video public URL:', publicUrl);

    // Update the video generation record with completed status and video URL
    const { error: updateError } = await supabaseClient
      .from('video_generations')
      .update({
        status: 'completed',
        video_url: publicUrl,
        generated_image_url: imageUrl,
        updated_at: new Date().toISOString(),
        webhook_response: JSON.stringify({
          completed_at: new Date().toISOString(),
          video_file_name: fileName,
          image_url: imageUrl
        })
      })
      .eq('id', generationId)
      .eq('user_id', userId);

    if (updateError) {
      console.error('Error updating video generation record:', updateError);
      throw updateError;
    }

    console.log('Video generation record updated successfully');

    // Notify the webhook proxy to release the webhook for this generation
    try {
      await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/video-webhook-cleanup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`
        },
        body: JSON.stringify({ generation_id: generationId })
      });
    } catch (cleanupError) {
      console.error('Error notifying webhook cleanup:', cleanupError);
      // Don't fail the entire request for cleanup errors
    }

    return new Response(JSON.stringify({ 
      success: true, 
      message: 'Video completion processed successfully',
      video_url: publicUrl 
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in video completion webhook:', error);
    
    return new Response(JSON.stringify({ 
      success: false, 
      error: error.message,
      message: 'Failed to process video completion'
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});