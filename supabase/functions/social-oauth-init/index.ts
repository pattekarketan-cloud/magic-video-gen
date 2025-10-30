import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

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
    const platform = url.searchParams.get('platform');
    const userId = url.searchParams.get('user_id');
    const redirectUrl = url.searchParams.get('redirect_url');

    if (!platform || !userId || !redirectUrl) {
      return new Response(
        JSON.stringify({ error: 'Missing required parameters' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let authUrl = '';
    const state = `${userId}:${platform}:${redirectUrl}`;
    const encodedState = encodeURIComponent(state);

    switch (platform) {
      case 'facebook': {
        const fbAppId = Deno.env.get('FACEBOOK_APP_ID');
        const callbackUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/social-oauth-callback`;
        authUrl = `https://www.facebook.com/v18.0/dialog/oauth?client_id=${fbAppId}&redirect_uri=${encodeURIComponent(callbackUrl)}&state=${encodedState}&scope=pages_manage_posts,pages_read_engagement`;
        break;
      }
      case 'instagram': {
        const fbAppId = Deno.env.get('FACEBOOK_APP_ID');
        const callbackUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/social-oauth-callback`;
        authUrl = `https://www.facebook.com/v18.0/dialog/oauth?client_id=${fbAppId}&redirect_uri=${encodeURIComponent(callbackUrl)}&state=${encodedState}&scope=instagram_basic,instagram_content_publish`;
        break;
      }
      case 'youtube': {
        const ytClientId = Deno.env.get('YOUTUBE_CLIENT_ID');
        const callbackUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/social-oauth-callback`;
        // Added youtube scope to read channel information
        const scopes = [
          'https://www.googleapis.com/auth/youtube.upload',
          'https://www.googleapis.com/auth/youtube.readonly'
        ].join(' ');
        authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${ytClientId}&redirect_uri=${encodeURIComponent(callbackUrl)}&response_type=code&scope=${encodeURIComponent(scopes)}&state=${encodedState}&access_type=offline&prompt=consent`;
        break;
      }
      default:
        return new Response(
          JSON.stringify({ error: 'Unsupported platform' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }

    return new Response(null, {
      status: 302,
      headers: {
        ...corsHeaders,
        'Location': authUrl,
      },
    });
  } catch (error: any) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
