import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    const error = url.searchParams.get('error');

    if (error) {
      const redirectUrl = state?.split(':')[1] || '/';
      return new Response(null, {
        status: 302,
        headers: { 'Location': `${redirectUrl}?error=${error}` },
      });
    }

    if (!code || !state) {
      return new Response('Missing code or state', { status: 400 });
    }

    const [userId, redirectUrl] = state.split(':');
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Exchange code for tokens based on platform
    // This is simplified - you'll need to implement token exchange for each platform
    const platform = url.searchParams.get('platform') || 'facebook';
    
    let accessToken = '';
    let refreshToken = '';
    let expiresIn = 0;
    let platformUserId = '';
    let platformUsername = '';

    // TODO: Implement actual token exchange for each platform
    // For now, this is a placeholder

    // Store tokens in database
    const { error: dbError } = await supabase
      .from('social_media_connections')
      .upsert({
        user_id: userId,
        platform,
        access_token: accessToken,
        refresh_token: refreshToken,
        token_expires_at: new Date(Date.now() + expiresIn * 1000).toISOString(),
        platform_user_id: platformUserId,
        platform_username: platformUsername,
      }, {
        onConflict: 'user_id,platform'
      });

    if (dbError) {
      console.error('Database error:', dbError);
      return new Response(null, {
        status: 302,
        headers: { 'Location': `${redirectUrl}?error=database_error` },
      });
    }

    return new Response(null, {
      status: 302,
      headers: { 'Location': `${redirectUrl}?success=true` },
    });
  } catch (error: any) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
