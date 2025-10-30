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
      // Extract redirect URL from state properly - format is userId:platform:redirectUrl
      const parts = state?.split(':') ?? [];
      const redirectUrl = parts.length >= 3 ? parts.slice(2).join(':') : '/';
      return new Response(null, {
        status: 302,
        headers: { 'Location': `${redirectUrl}?error=${encodeURIComponent(error)}` },
      });
    }

    if (!code || !state) {
      return new Response('Missing code or state', { status: 400 });
    }

    // Split state properly - format is userId:platform:redirectUrl
    const parts = state.split(':');
    if (parts.length < 3) {
      return new Response('Invalid state format', { status: 400 });
    }
    
    const userId = parts[0];
    const platform = parts[1];
    const redirectUrl = parts.slice(2).join(':'); // Rejoin in case redirectUrl has colons
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Exchange code for tokens based on platform
    let accessToken = '';
    let refreshToken = '';
    let expiresIn = 0;
    let platformUserId = '';
    let platformUsername = '';

    switch (platform) {
      case 'facebook':
      case 'instagram': {
        const fbAppId = Deno.env.get('FACEBOOK_APP_ID');
        const fbAppSecret = Deno.env.get('FACEBOOK_APP_SECRET');
        const callbackUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/social-oauth-callback`;
        
        // Exchange code for access token
        const tokenResponse = await fetch(
          `https://graph.facebook.com/v18.0/oauth/access_token?` +
          `client_id=${fbAppId}&` +
          `client_secret=${fbAppSecret}&` +
          `redirect_uri=${encodeURIComponent(callbackUrl)}&` +
          `code=${code}`
        );
        
        const tokenData = await tokenResponse.json();
        
        if (tokenData.error) {
          throw new Error(tokenData.error.message);
        }
        
        accessToken = tokenData.access_token;
        expiresIn = tokenData.expires_in || 5183944; // ~60 days default
        
        // Get user info
        const userResponse = await fetch(
          `https://graph.facebook.com/v18.0/me?fields=id,name&access_token=${accessToken}`
        );
        const userData = await userResponse.json();
        
        platformUserId = userData.id;
        platformUsername = userData.name;
        
        // Exchange short-lived token for long-lived token
        const longLivedResponse = await fetch(
          `https://graph.facebook.com/v18.0/oauth/access_token?` +
          `grant_type=fb_exchange_token&` +
          `client_id=${fbAppId}&` +
          `client_secret=${fbAppSecret}&` +
          `fb_exchange_token=${accessToken}`
        );
        
        const longLivedData = await longLivedResponse.json();
        if (longLivedData.access_token) {
          accessToken = longLivedData.access_token;
          expiresIn = longLivedData.expires_in || 5183944;
        }
        
        break;
      }
      case 'youtube': {
        const ytClientId = Deno.env.get('YOUTUBE_CLIENT_ID');
        const ytClientSecret = Deno.env.get('YOUTUBE_CLIENT_SECRET');
        const callbackUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/social-oauth-callback`;
        
        // Exchange code for tokens
        const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code,
            client_id: ytClientId,
            client_secret: ytClientSecret,
            redirect_uri: callbackUrl,
            grant_type: 'authorization_code',
          }),
        });
        
        const tokenData = await tokenResponse.json();
        
        if (tokenData.error) {
          throw new Error(tokenData.error_description || tokenData.error);
        }
        
        accessToken = tokenData.access_token;
        refreshToken = tokenData.refresh_token || '';
        expiresIn = tokenData.expires_in || 3600;
        
        console.log('YouTube token exchange successful');
        console.log('Access token length:', accessToken?.length || 0);
        console.log('Refresh token length:', refreshToken?.length || 0);
        
        // Get channel info
        const channelResponse = await fetch(
          `https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true`,
          {
            headers: { 'Authorization': `Bearer ${accessToken}` }
          }
        );
        
        console.log('YouTube API response status:', channelResponse.status);
        const channelData = await channelResponse.json();
        console.log('YouTube channel API response:', JSON.stringify(channelData));
        
        if (channelData.error) {
          console.error('YouTube API error:', channelData.error);
          throw new Error(`YouTube API error: ${channelData.error.message || 'Unknown error'}`);
        }
        
        if (channelData.items && channelData.items.length > 0) {
          platformUserId = channelData.items[0].id;
          platformUsername = channelData.items[0].snippet.title;
        } else {
          throw new Error('No YouTube channel found. Please create a YouTube channel first at youtube.com and then reconnect.');
        }
        
        break;
      }
      default:
        throw new Error('Unsupported platform');
    }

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
        headers: { 'Location': `${redirectUrl}?error=${encodeURIComponent('Database error: ' + dbError.message)}` },
      });
    }

    return new Response(null, {
      status: 302,
      headers: { 'Location': `${redirectUrl}?success=true` },
    });
  } catch (error: any) {
    console.error('Error:', error);
    // Try to redirect back with error message
    try {
      const url = new URL(req.url);
      const state = url.searchParams.get('state');
      const parts = state?.split(':') ?? [];
      const redirectUrl = parts.length >= 3 ? parts.slice(2).join(':') : '/';
      return new Response(null, {
        status: 302,
        headers: { 'Location': `${redirectUrl}?error=${encodeURIComponent(error.message)}` },
      });
    } catch {
      return new Response(
        JSON.stringify({ error: error.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
  }
});
