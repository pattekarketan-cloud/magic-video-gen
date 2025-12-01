import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const KIE_API_KEY = Deno.env.get("KIE_API_KEY");
const KIE_API_BASE = "https://api.kie.ai/api/v1/jobs";
const KIE_FILE_UPLOAD_URL = "https://kieai.redpandaai.co/api/file-base64-upload";

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { avatarFile, audioFile, prompt, userId } = await req.json();

    console.log('🎬 Starting video generation for user:', userId);

    if (!KIE_API_KEY) {
      throw new Error("KIE_API_KEY not configured");
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Check user balance
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('credits')
      .eq('user_id', userId)
      .single();

    if (profileError || !profile) {
      throw new Error('Failed to fetch user balance');
    }

    if (profile.credits < 40) {
      return new Response(
        JSON.stringify({ error: 'Insufficient balance. Required: ₹40' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Convert avatar to base64 (keep data URL format for Kie.ai)
    const avatarBase64Data = avatarFile.startsWith('data:') 
      ? avatarFile 
      : `data:image/png;base64,${avatarFile}`;

    // Convert audio to base64 (keep data URL format for Kie.ai)
    const audioBase64Data = audioFile.startsWith('data:') 
      ? audioFile 
      : `data:audio/mpeg;base64,${audioFile}`;

    // Log file sizes for debugging
    const avatarBase64 = avatarBase64Data.split(',')[1] || avatarBase64Data;
    const audioBase64 = audioBase64Data.split(',')[1] || audioBase64Data;
    console.log(`📊 Avatar size: ${(avatarBase64.length * 0.75 / 1024).toFixed(2)} KB`);
    console.log(`📊 Audio size: ${(audioBase64.length * 0.75 / 1024).toFixed(2)} KB`);

    // Upload avatar to Kie.ai
    console.log('📤 Uploading avatar to Kie.ai');
    const avatarUploadResponse = await fetch(KIE_FILE_UPLOAD_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${KIE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        base64Data: avatarBase64Data,
        uploadPath: 'avatars',
        fileName: `avatar_${userId}_${Date.now()}.png`
      })
    });

    if (!avatarUploadResponse.ok) {
      const errorText = await avatarUploadResponse.text();
      console.error('❌ Avatar upload failed:', avatarUploadResponse.status, errorText);
      throw new Error(`Failed to upload avatar to Kie.ai: ${avatarUploadResponse.status} - ${errorText}`);
    }

    const avatarData = await avatarUploadResponse.json();
    console.log('📦 Avatar upload response:', JSON.stringify(avatarData));
    
    if (!avatarData.success || !avatarData.data?.downloadUrl) {
      console.error('❌ No avatar URL in response:', avatarData);
      throw new Error(`Avatar upload failed: ${avatarData.msg || 'No URL returned'}`);
    }
    
    const avatarUrl = avatarData.data.downloadUrl;
    console.log('✅ Avatar uploaded:', avatarUrl);

    // Upload audio to Kie.ai
    console.log('📤 Uploading audio to Kie.ai');
    const audioUploadResponse = await fetch(KIE_FILE_UPLOAD_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${KIE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        base64Data: audioBase64Data,
        uploadPath: 'audio',
        fileName: `audio_${userId}_${Date.now()}.mp3`
      })
    });

    if (!audioUploadResponse.ok) {
      const errorText = await audioUploadResponse.text();
      console.error('❌ Audio upload failed:', audioUploadResponse.status, errorText);
      throw new Error(`Failed to upload audio to Kie.ai: ${audioUploadResponse.status} - ${errorText}`);
    }

    const audioData = await audioUploadResponse.json();
    console.log('📦 Audio upload response:', JSON.stringify(audioData));
    
    if (!audioData.success || !audioData.data?.downloadUrl) {
      console.error('❌ No audio URL in response:', audioData);
      throw new Error(`Audio upload failed: ${audioData.msg || 'No URL returned'}`);
    }
    
    const audioUrl = audioData.data.downloadUrl;
    console.log('✅ Audio uploaded:', audioUrl);

    // Create video generation task
    console.log('🎥 Creating video generation task');
    const taskPayload = {
      model: "kie-infinitalk",
      input: {
        image: avatarUrl,
        audio: audioUrl,
        prompt: prompt || "A person talking naturally.",
        resolution: "480p"
      }
    };

    const taskResponse = await fetch(`${KIE_API_BASE}/createTask`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${KIE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(taskPayload)
    });

    if (!taskResponse.ok) {
      const errorText = await taskResponse.text();
      console.error('❌ Kie.ai task creation error:', errorText);
      throw new Error('Failed to create video generation task');
    }

    const taskData = await taskResponse.json();
    const taskId = taskData.data?.taskId || taskData.taskId;
    console.log('✅ Task created:', taskId);

    // Deduct balance using update_user_credits
    const { data: updateResult, error: deductError } = await supabase.rpc('update_user_credits', {
      p_user_id: userId,
      p_amount: 40,
      p_type: 'deduction',
      p_description: 'Audio-to-video generation'
    });

    if (deductError || !updateResult) {
      console.error('❌ Failed to deduct balance:', deductError);
      throw new Error('Failed to deduct balance');
    }

    // Create generation record
    const { data: generation, error: genError } = await supabase
      .from('generations')
      .insert({
        user_id: userId,
        type: 'audio-to-video',
        model: 'kie-infinitalk',
        prompt: prompt || "A person talking naturally.",
        task_id: taskId,
        cost: 40,
        status: 'processing',
        avatar_url: avatarUrl,
        audio_url: audioUrl
      })
      .select()
      .single();

    if (genError) {
      console.error('❌ Failed to create generation record:', genError);
      throw new Error('Failed to create generation record');
    }

    // Create transaction record
    await supabase.from('transactions').insert({
      user_id: userId,
      type: 'deduction',
      amount: 40,
      description: 'Audio-to-video generation',
      generation_id: generation.id
    });

    console.log('✅ Generation started:', generation.id);

    return new Response(
      JSON.stringify({ 
        success: true, 
        taskId, 
        generationId: generation.id,
        message: 'Video generation started successfully'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('❌ Error in generate-video-kie:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});