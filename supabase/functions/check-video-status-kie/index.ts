import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const KIE_API_KEY = Deno.env.get("KIE_API_KEY");
const KIE_API_BASE = "https://api.kie.ai/api/v1/jobs";

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { taskId, generationId, userId } = await req.json();

    console.log('🔍 Checking status for task:', taskId);

    if (!KIE_API_KEY) {
      throw new Error("KIE_API_KEY not configured");
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Check task status with Kie.ai
    const statusResponse = await fetch(`${KIE_API_BASE}/getTask/${taskId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${KIE_API_KEY}`,
      }
    });

    if (!statusResponse.ok) {
      throw new Error('Failed to fetch task status from Kie.ai');
    }

    const statusData = await statusResponse.json();
    console.log('📊 Task status:', statusData);

    const state = statusData.data?.state || statusData.state;
    const code = statusData.data?.code || statusData.code;

    // Handle failure
    if (state === 'fail' || code === 501) {
      console.log('❌ Task failed');
      
      // Update generation status
      await supabase
        .from('generations')
        .update({
          status: 'failed',
          error_message: 'Video generation failed'
        })
        .eq('id', generationId);

      // Refund user balance
      await supabase
        .from('user_wallets')
        .update({
          balance: supabase.raw('balance + 40'),
          updated_at: new Date().toISOString()
        })
        .eq('user_id', userId);

      // Create refund transaction
      await supabase.from('transactions').insert({
        user_id: userId,
        type: 'refund',
        amount: 40,
        description: 'Refund for failed video generation',
        generation_id: generationId
      });

      return new Response(
        JSON.stringify({ 
          status: 'failed',
          message: 'Video generation failed. Balance refunded.'
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Handle success
    if (state === 'success' && code === 200) {
      console.log('✅ Task completed successfully');
      
      // Parse result JSON to extract video URL
      const resultJson = statusData.data?.resultJson || statusData.resultJson;
      let videoUrl = null;

      if (resultJson) {
        try {
          const parsed = typeof resultJson === 'string' ? JSON.parse(resultJson) : resultJson;
          
          // Extract video URL from resultUrls array
          if (parsed.resultUrls && Array.isArray(parsed.resultUrls) && parsed.resultUrls.length > 0) {
            videoUrl = parsed.resultUrls[0];
          } else if (parsed.videoUrl) {
            videoUrl = parsed.videoUrl;
          } else if (parsed.url) {
            videoUrl = parsed.url;
          }
        } catch (parseError) {
          console.error('Error parsing resultJson:', parseError);
        }
      }

      if (!videoUrl) {
        console.error('❌ No video URL found in result');
        throw new Error('No video URL found in result');
      }

      console.log('🎬 Video URL:', videoUrl);

      // Update generation with video URL
      await supabase
        .from('generations')
        .update({
          status: 'completed',
          result_url: videoUrl
        })
        .eq('id', generationId);

      return new Response(
        JSON.stringify({ 
          status: 'completed',
          videoUrl,
          message: 'Video generation completed successfully'
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Still processing
    return new Response(
      JSON.stringify({ 
        status: 'processing',
        message: 'Video is still being generated'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('❌ Error in check-video-status-kie:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});