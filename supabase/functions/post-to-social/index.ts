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
    const { videoId, title, description, tags } = await req.json();

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get video details
    const { data: video, error: videoError } = await supabase
      .from('video_generations')
      .select('*')
      .eq('id', videoId)
      .single();

    if (videoError || !video) {
      throw new Error('Video not found');
    }

    // If title/description/tags provided, update the video record
    if (title || description || tags) {
      await supabase
        .from('video_generations')
        .update({
          title: title || null,
          description: description || null,
          tags: tags || null,
        })
        .eq('id', videoId);
    }

    // Get user's connected social accounts
    const { data: connections, error: connectionsError } = await supabase
      .from('social_media_connections')
      .select('*')
      .eq('user_id', video.user_id);

    if (connectionsError || !connections || connections.length === 0) {
      throw new Error('No social media accounts connected');
    }

    const postedPlatforms = [];
    const failedPlatforms: Array<{platform: string, error: string}> = [];

    // Post to each connected platform
    for (const connection of connections) {
      try {
        switch (connection.platform) {
          case 'facebook':
            await postToFacebook(video, connection, title, description);
            postedPlatforms.push('facebook');
            break;
          case 'instagram':
            await postToInstagram(video, connection, title, description);
            postedPlatforms.push('instagram');
            break;
          case 'youtube':
            await postToYouTube(video, connection, title, description, tags);
            postedPlatforms.push('youtube');
            break;
        }
      } catch (error: any) {
        console.error(`Error posting to ${connection.platform}:`, error);
        failedPlatforms.push({
          platform: connection.platform,
          error: error.message
        });
      }
    }

    // Update video record only if at least one platform succeeded
    if (postedPlatforms.length > 0) {
      await supabase
        .from('video_generations')
        .update({ posted_to_platforms: postedPlatforms })
        .eq('id', videoId);
    }

    // Return error if all platforms failed
    if (postedPlatforms.length === 0) {
      const errorDetails = failedPlatforms.map(f => `${f.platform}: ${f.error}`).join(', ');
      return new Response(
        JSON.stringify({ 
          error: 'Failed to post to any platform. ' + errorDetails,
          failedPlatforms 
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Return partial success if some platforms failed
    return new Response(
      JSON.stringify({ 
        success: true, 
        platforms: postedPlatforms,
        failedPlatforms: failedPlatforms.length > 0 ? failedPlatforms : undefined
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function postToFacebook(video: any, connection: any, title?: string, description?: string) {
  // Get Facebook Page token
  const pageTokenResponse = await fetch(
    `https://graph.facebook.com/v18.0/me/accounts?access_token=${connection.access_token}`
  );
  const pageData = await pageTokenResponse.json();
  
  if (!pageData.data || pageData.data.length === 0) {
    throw new Error('No Facebook pages found');
  }

  const pageAccessToken = pageData.data[0].access_token;
  const pageId = pageData.data[0].id;

  // Post video to Facebook Page
  const response = await fetch(
    `https://graph.facebook.com/v18.0/${pageId}/videos`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        file_url: video.video_url,
        description: description || video.caption,
        access_token: pageAccessToken,
      }),
    }
  );

  const result = await response.json();
  if (result.error) {
    throw new Error(result.error.message);
  }
}

async function postToInstagram(video: any, connection: any, title?: string, description?: string) {
  console.log('Starting Instagram posting...');
  
  // Get Instagram Business Account ID
  const accountResponse = await fetch(
    `https://graph.facebook.com/v18.0/me/accounts?access_token=${connection.access_token}`
  );
  const accountData = await accountResponse.json();
  
  if (!accountData.data || accountData.data.length === 0) {
    throw new Error('No Instagram business account found');
  }

  const pageId = accountData.data[0].id;
  console.log('Facebook Page ID:', pageId);
  
  // Get Instagram account
  const igAccountResponse = await fetch(
    `https://graph.facebook.com/v18.0/${pageId}?fields=instagram_business_account&access_token=${connection.access_token}`
  );
  const igAccountData = await igAccountResponse.json();
  const igUserId = igAccountData.instagram_business_account?.id;

  if (!igUserId) {
    throw new Error('Instagram business account not linked to this Facebook page');
  }
  
  console.log('Instagram Business Account ID:', igUserId);

  // Create media container for Reels
  const containerResponse = await fetch(
    `https://graph.facebook.com/v18.0/${igUserId}/media`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        video_url: video.video_url,
        caption: description || video.caption,
        media_type: 'REELS',
        access_token: connection.access_token,
      }),
    }
  );

  const containerData = await containerResponse.json();
  console.log('Container creation response:', JSON.stringify(containerData));
  
  if (containerData.error) {
    throw new Error(`Failed to create media container: ${containerData.error.message}`);
  }

  if (!containerData.id) {
    throw new Error('No media container ID returned from Instagram API');
  }

  const containerId = containerData.id;
  console.log('Media container created:', containerId);

  // Wait for the media to be processed (poll status)
  let isReady = false;
  let attempts = 0;
  const maxAttempts = 30; // 30 attempts * 2 seconds = 1 minute max wait
  
  while (!isReady && attempts < maxAttempts) {
    await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds between checks
    
    const statusResponse = await fetch(
      `https://graph.facebook.com/v18.0/${containerId}?fields=status_code&access_token=${connection.access_token}`
    );
    const statusData = await statusResponse.json();
    console.log(`Container status (attempt ${attempts + 1}):`, JSON.stringify(statusData));
    
    if (statusData.error) {
      throw new Error(`Failed to check container status: ${statusData.error.message}`);
    }
    
    if (statusData.status_code === 'FINISHED') {
      isReady = true;
    } else if (statusData.status_code === 'ERROR') {
      throw new Error('Instagram media processing failed');
    }
    
    attempts++;
  }

  if (!isReady) {
    throw new Error('Instagram media processing timed out');
  }

  console.log('Media container ready, publishing...');

  // Publish media
  const publishResponse = await fetch(
    `https://graph.facebook.com/v18.0/${igUserId}/media_publish`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        creation_id: containerId,
        access_token: connection.access_token,
      }),
    }
  );

  const publishData = await publishResponse.json();
  console.log('Publish response:', JSON.stringify(publishData));
  
  if (publishData.error) {
    throw new Error(`Failed to publish to Instagram: ${publishData.error.message}`);
  }

  console.log('Successfully published to Instagram! Post ID:', publishData.id);
}

async function postToYouTube(video: any, connection: any, title?: string, description?: string, tags?: string[]) {
  try {
    console.log('YouTube upload starting - checking token...');
    console.log('Connection object keys:', Object.keys(connection));
    console.log('Access token length:', connection.access_token?.length || 0);
    console.log('Refresh token length:', connection.refresh_token?.length || 0);
    console.log('Token expires at:', connection.token_expires_at);
    
    if (!connection.access_token) {
      throw new Error('No access token found in connection. Please reconnect your YouTube account.');
    }
    
    if (!connection.refresh_token) {
      throw new Error('No refresh token found. Please reconnect your YouTube account with proper permissions.');
    }
    
    // Check if token needs refresh
    let accessToken = connection.access_token;
    const tokenExpiry = new Date(connection.token_expires_at);
    const now = new Date();
    
    console.log('Token expiry date:', tokenExpiry.toISOString());
    console.log('Current time:', now.toISOString());
    console.log('Token expired:', tokenExpiry < now);
    console.log('Time until expiry (minutes):', (tokenExpiry.getTime() - now.getTime()) / (60 * 1000));
    
    // Refresh token if expired or expiring soon (within 5 minutes)
    if (tokenExpiry < new Date(now.getTime() + 5 * 60 * 1000) && connection.refresh_token) {
      console.log('Token needs refresh - starting refresh process...');
      
      const refreshResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: Deno.env.get('YOUTUBE_CLIENT_ID') || '',
          client_secret: Deno.env.get('YOUTUBE_CLIENT_SECRET') || '',
          refresh_token: connection.refresh_token,
          grant_type: 'refresh_token',
        }),
      });
      
      const refreshData = await refreshResponse.json();
      console.log('Refresh response status:', refreshResponse.status);
      console.log('Refresh response:', JSON.stringify(refreshData));
      
      if (refreshData.error) {
        throw new Error('Token refresh failed: ' + (refreshData.error_description || refreshData.error));
      }
      
      accessToken = refreshData.access_token;
      console.log('New access token obtained');
      
      // Update token in database
      const supabase = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      );
      
      const { error: updateError } = await supabase
        .from('social_media_connections')
        .update({
          access_token: accessToken,
          token_expires_at: new Date(Date.now() + (refreshData.expires_in || 3600) * 1000).toISOString(),
        })
        .eq('id', connection.id);
      
      if (updateError) {
        console.error('Failed to update token in database:', updateError);
      } else {
        console.log('YouTube token refreshed and saved successfully');
      }
    } else {
      console.log('Token is still valid, no refresh needed');
    }
    
    console.log('Starting YouTube video upload...');
    
    // Step 1: Download the video file
    const videoResponse = await fetch(video.video_url);
    if (!videoResponse.ok) {
      throw new Error('Failed to download video from URL');
    }
    const videoBlob = await videoResponse.blob();
    const videoBuffer = await videoBlob.arrayBuffer();
    
    console.log(`Video downloaded, size: ${videoBuffer.byteLength} bytes`);

    // Step 2: Initiate resumable upload with title, description, and tags
    const snippet: any = {
      title: title || video.caption?.substring(0, 100) || 'Video Upload',
      description: description || video.caption || '',
      categoryId: '22', // People & Blogs
    };

    // Add tags if provided
    if (tags && tags.length > 0) {
      snippet.tags = tags;
    }

    const metadata = {
      snippet,
      status: {
        privacyStatus: 'public',
      },
    };

    const initResponse = await fetch(
      'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'X-Upload-Content-Length': videoBuffer.byteLength.toString(),
          'X-Upload-Content-Type': 'video/mp4',
        },
        body: JSON.stringify(metadata),
      }
    );

    if (!initResponse.ok) {
      const errorText = await initResponse.text();
      console.error('YouTube upload init failed:', errorText);
      throw new Error(`Failed to initiate YouTube upload: ${errorText}`);
    }

    const uploadUrl = initResponse.headers.get('Location');
    if (!uploadUrl) {
      throw new Error('No upload URL received from YouTube');
    }
    
    console.log('Upload URL received, uploading video...');

    // Step 3: Upload the video file
    const uploadResponse = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': 'video/mp4',
      },
      body: videoBuffer,
    });

    if (!uploadResponse.ok) {
      const errorText = await uploadResponse.text();
      console.error('YouTube video upload failed:', errorText);
      throw new Error(`Failed to upload video to YouTube: ${errorText}`);
    }

    const result = await uploadResponse.json();
    console.log('YouTube upload successful! Video ID:', result.id);
  } catch (error: any) {
    console.error('YouTube upload error:', error);
    throw error;
  }
}
