import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const WEBHOOKS = [
  'https://ai.kpstructures.com/webhook/53a55200-fb2d-4dec-88e3-58611d7ee1ed',
  'https://ai.kpstructures.com/webhook/8411be6e-e53b-4f0c-94ff-b52f9a2c7140',
  'https://ai.kpstructures.com/webhook/52e57bd2-9c30-4857-86ea-6973ed248a43',
  'https://ai.kpstructures.com/webhook/46b3c6ba-0c05-43f2-af90-36501dee166e',
  'https://ai.kpstructures.com/webhook/e7203059-15ce-48d5-ab05-df32c3bf8db3',
  'https://ai.kpstructures.com/webhook/7cadd6a6-0dde-4783-bc93-1e0141b84d00',
  'https://ai.kpstructures.com/webhook/5801fdbd-1945-4222-98bc-490e6e20a195',
  'https://ai.kpstructures.com/webhook/c4c539b6-0f23-4fdb-8017-51ffa08a0107',
  'https://ai.kpstructures.com/webhook/45d6312d-776d-4df5-9fdc-e95c0b7d022d',
  'https://ai.kpstructures.com/webhook/a5617778-e1ef-4e1e-892f-05b8c79e23d3'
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