import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const WEBHOOKS = [
  'https://ai.kpstructures.com/webhook/53a55200-fb2d-4dec-88e3-58611d7ee1ed',
  'https://ai.kpstructures.com/webhook/7089eed2-4480-45df-b6c3-8e2013fbe255',
  'https://ai.kpstructures.com/webhook/e17676e7-7091-4131-be15-752e08952188',
  'https://ai.kpstructures.com/webhook/be867b5e-ebba-4435-9a5b-f7129b541ffa',
  'https://ai.kpstructures.com/webhook/19abd129-030e-43e3-a254-69239b3d4de6',
  'https://ai.kpstructures.com/webhook/0c8bd776-6855-4242-8de4-c8af2985d304',
  'https://ai.kpstructures.com/webhook/181e6834-5151-4012-8dcb-b966d2d86577',
  'https://ai.kpstructures.com/webhook/8b9ef8d6-fcca-4198-a4f6-8d1d397a0e45',
  'https://ai.kpstructures.com/webhook/4fefb92f-3808-45db-9ef1-1ec8f3dce9ca',
  'https://ai.kpstructures.com/webhook/468b59b7-f3b5-44d6-bdb4-3467fb4a5fe9'
];

// Initialize Supabase client
const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseKey);

// Global webhook status tracking
const activeWebhooks = new Map<string, string>(); // generationId -> webhookUrl

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('Video webhook proxy called');
    
    // Get the form data from the request
    const formData = await req.formData();
    const generationId = formData.get('generation_id') as string;
    
    if (!generationId) {
      throw new Error('Generation ID is required');
    }

    console.log('FormData received, selecting available webhook...');
    
    // Find available webhook
    const availableWebhook = findAvailableWebhook();
    
    if (!availableWebhook) {
      console.log('All webhooks are busy');
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'SERVER_OVERLOADED',
        message: 'All servers are currently processing requests. Please try again after 5 minutes.',
        activeWebhooks: activeWebhooks.size
      }), {
        status: 503,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Mark webhook as active
    activeWebhooks.set(generationId, availableWebhook);
    console.log(`Using webhook: ${availableWebhook} for generation: ${generationId}`);
    
    // Set a timeout to clean up after 10 minutes (max processing time)
    setTimeout(() => {
      if (activeWebhooks.has(generationId)) {
        console.log(`Cleaning up webhook for generation: ${generationId}`);
        activeWebhooks.delete(generationId);
      }
    }, 10 * 60 * 1000); // 10 minutes
    
    const response = await fetch(availableWebhook, {
      method: 'POST',
      body: formData,
      // Don't set Content-Type header, let fetch handle it for FormData
    });

    console.log('n8n webhook response status:', response.status);
    console.log('n8n webhook response ok:', response.ok);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('n8n webhook error:', errorText);
      // Release webhook on error
      activeWebhooks.delete(generationId);
      throw new Error(`Webhook failed with status ${response.status}: ${errorText}`);
    }

    // Try to get response as JSON, fallback to text
    let responseData;
    try {
      responseData = await response.json();
    } catch (e) {
      responseData = await response.text();
    }

    console.log('n8n webhook success response:', responseData);

    return new Response(JSON.stringify({ 
      success: true, 
      message: 'Video generation started successfully',
      webhookResponse: responseData,
      webhookUsed: availableWebhook,
      activeWebhooks: activeWebhooks.size
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in video webhook proxy:', error);
    
    // Clean up webhook on error
    const formData = await req.formData().catch(() => new FormData());
    const generationId = formData.get('generation_id') as string;
    if (generationId && activeWebhooks.has(generationId)) {
      activeWebhooks.delete(generationId);
    }
    
    return new Response(JSON.stringify({ 
      success: false, 
      error: error.message,
      message: 'Failed to forward request to video generation webhook'
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

// Helper function to find an available webhook
function findAvailableWebhook(): string | null {
  // Clean up any webhooks that have been active for more than 10 minutes
  const now = Date.now();
  const maxAge = 10 * 60 * 1000; // 10 minutes
  
  for (const [generationId, webhookUrl] of activeWebhooks.entries()) {
    // This is a simple cleanup - in production you might want to track timestamps
    // For now, we'll rely on the setTimeout cleanup
  }
  
  // Find first available webhook
  for (const webhook of WEBHOOKS) {
    const isActive = Array.from(activeWebhooks.values()).includes(webhook);
    if (!isActive) {
      return webhook;
    }
  }
  
  return null; // All webhooks are busy
}