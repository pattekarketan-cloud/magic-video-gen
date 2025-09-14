import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Global webhook status tracking (shared with video-webhook-proxy)
const activeWebhooks = new Map<string, string>(); // generationId -> webhookUrl

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('Video webhook cleanup called');
    
    const body = await req.json();
    const generationId = body.generation_id;
    
    if (!generationId) {
      throw new Error('Generation ID is required');
    }

    console.log(`Cleaning up webhook for generation: ${generationId}`);
    
    // Remove the webhook from active list
    if (activeWebhooks.has(generationId)) {
      const webhookUrl = activeWebhooks.get(generationId);
      activeWebhooks.delete(generationId);
      console.log(`Released webhook: ${webhookUrl} for generation: ${generationId}`);
    } else {
      console.log(`Generation ${generationId} was not found in active webhooks`);
    }

    return new Response(JSON.stringify({ 
      success: true, 
      message: 'Webhook cleanup completed successfully',
      activeWebhooks: activeWebhooks.size
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in video webhook cleanup:', error);
    return new Response(JSON.stringify({ 
      success: false, 
      error: error.message,
      message: 'Failed to cleanup webhook'
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});