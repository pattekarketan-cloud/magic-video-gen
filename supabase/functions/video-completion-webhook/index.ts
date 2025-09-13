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

  try {
    console.log('Video completion webhook called');
    
    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);
    
    // Get the form data from the request
    const formData = await req.formData();
    
    const userId = formData.get('user_id') as string;
    const videoFile = formData.get('video') as File;
    const generationId = formData.get('generation_id') as string;
    
    console.log('Received completion data:', { userId, generationId, hasVideo: !!videoFile });
    
    if (!userId || !videoFile || !generationId) {
      throw new Error('Missing required fields: user_id, video, or generation_id');
    }

    // Upload video to Supabase Storage
    const fileName = `${userId}/${generationId}/video.mp4`;
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('videos')
      .upload(fileName, videoFile, {
        contentType: 'video/mp4',
        upsert: true
      });

    if (uploadError) {
      console.error('Storage upload error:', uploadError);
      throw uploadError;
    }

    console.log('Video uploaded to storage:', uploadData.path);

    // Get public URL for the video
    const { data: urlData } = supabase.storage
      .from('videos')
      .getPublicUrl(fileName);

    // Update video generation record
    const { error: updateError } = await supabase
      .from('video_generations')
      .update({
        status: 'completed',
        video_url: urlData.publicUrl,
        updated_at: new Date().toISOString()
      })
      .eq('id', generationId);

    if (updateError) {
      console.error('Database update error:', updateError);
      throw updateError;
    }

    console.log('Video generation updated successfully');

    return new Response(JSON.stringify({ 
      success: true, 
      message: 'Video completed successfully',
      video_url: urlData.publicUrl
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