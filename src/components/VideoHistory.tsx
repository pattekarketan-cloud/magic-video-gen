import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Download, Video, Calendar, RefreshCw, Share2 } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface VideoGeneration {
  id: string;
  status: string;
  created_at: string;
  caption: string;
  video_url?: string;
  updated_at: string;
  posted_to_platforms?: any;
  post_to_social?: boolean;
}

export const VideoHistory = () => {
  const { user } = useAuth();
  const [videos, setVideos] = useState<VideoGeneration[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    if (user) {
      fetchVideos();
      
      // Set up real-time subscription for video_generations
      const channel = supabase
        .channel('video_history_changes')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'video_generations',
            filter: `user_id=eq.${user.id}`
          },
          (payload) => {
            console.log('VideoHistory real-time update received:', payload);
            // Refresh data when video status changes
            fetchVideos();
          }
        )
        .subscribe();

      // Set up periodic polling as backup (every 10 seconds)
      const pollInterval = setInterval(() => {
        console.log('VideoHistory: Periodic polling for updates...');
        fetchVideos();
      }, 10000);

      return () => {
        supabase.removeChannel(channel);
        clearInterval(pollInterval);
      };
    }
  }, [user]);

  const fetchVideos = async (loadMore = false) => {
    try {
      const limit = loadMore ? 10 : 5; // Show 5 initially, 10 when load more is clicked
      
      const { data, error } = await supabase
        .from('video_generations')
        .select('*')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      
      console.log('VideoHistory: Fetched videos:', data);
      setVideos(data || []);
      
      // Clean up old records (keep only latest 10)
      if (data && data.length === 10) {
        cleanupOldVideos();
      }
    } catch (error) {
      console.error('Error fetching videos:', error);
      toast({
        title: "Error",
        description: "Failed to fetch video history",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  };

  const cleanupOldVideos = async () => {
    try {
      // Get all videos for this user, ordered by created_at
      const { data: allVideos } = await supabase
        .from('video_generations')
        .select('id, created_at')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false });

      if (allVideos && allVideos.length > 10) {
        // Get IDs of videos beyond the 10 most recent
        const videosToDelete = allVideos.slice(10);
        const idsToDelete = videosToDelete.map(v => v.id);
        
        // Delete old videos
        await supabase
          .from('video_generations')
          .delete()
          .in('id', idsToDelete);
        
        console.log(`Cleaned up ${idsToDelete.length} old video records`);
      }
    } catch (error) {
      console.error('Error cleaning up old videos:', error);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    setShowMore(false);
    fetchVideos();
  };

  const handleLoadMore = () => {
    setLoadingMore(true);
    setShowMore(true);
    fetchVideos(true);
  };

  const handleDownload = async (videoUrl: string, caption: string) => {
    try {
      // First try fetch approach for same-origin or CORS-enabled URLs
      const response = await fetch(videoUrl, { mode: 'cors' });
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `video-${caption.substring(0, 30).replace(/[^a-zA-Z0-9]/g, '-')}.mp4`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        
        toast({
          title: "Download Started",
          description: "Your video download has started",
        });
        return;
      }
      throw new Error('Fetch failed');
    } catch (error) {
      console.log('Fetch download failed, opening in new tab:', error);
      // Fallback: open in new tab for CORS-restricted URLs
      window.open(videoUrl, '_blank');
      toast({
        title: "Video Opened",
        description: "Video opened in new tab. Right-click and 'Save video as' to download.",
      });
    }
  };

  const handlePostToSocial = async (videoId: string) => {
    try {
      toast({
        title: "Posting to Social Media",
        description: "Your video is being posted to connected platforms...",
      });

      const response = await supabase.functions.invoke('post-to-social', {
        body: { videoId }
      });

      // Handle both error and data responses
      const data = response.data;
      const error = response.error;
      
      // If there's a FunctionsHttpError, check if response contains error details
      if (error) {
        // Try to extract error details from the response
        if (data?.error) {
          throw new Error(data.error);
        } else if (data?.failedPlatforms) {
          const failedList = data.failedPlatforms.map((f: any) => `${f.platform}: ${f.error}`).join('\n');
          throw new Error(`Failed to post:\n${failedList}`);
        } else {
          throw error;
        }
      }

      // Check if posting was successful
      if (data?.platforms && data.platforms.length > 0) {
        const successMsg = `Posted to: ${data.platforms.join(', ')}`;
        const warningMsg = data.failedPlatforms ? 
          `\nFailed: ${data.failedPlatforms.map((f: any) => f.platform).join(', ')}` : '';
        
        toast({
          title: data.failedPlatforms ? "Partially Posted" : "Posted Successfully",
          description: successMsg + warningMsg,
          variant: data.failedPlatforms ? "default" : "default",
        });
      } else if (data?.error) {
        throw new Error(data.error);
      }

      // Refresh the video list
      fetchVideos();
    } catch (error: any) {
      console.error('Post to social error:', error);
      
      // Show detailed error message
      let errorMessage = "Failed to post video to social media";
      if (error.message) {
        if (error.message.includes('No Facebook pages found')) {
          errorMessage = "Facebook: You need a Facebook Page to post videos. Connect a Page in your Facebook settings.";
        } else if (error.message.includes('No Instagram business account')) {
          errorMessage = "Instagram: You need to convert to a Business/Creator account and link it to a Facebook Page.";
        } else if (error.message.includes('authentication credential')) {
          errorMessage = "YouTube: Authentication failed. Please reconnect your YouTube account.";
        } else {
          errorMessage = error.message;
        }
      }
      
      toast({
        title: "Post Failed",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'default';
      case 'pending': return 'secondary';
      case 'processing': return 'secondary';
      case 'failed': return 'destructive';
      default: return 'outline';
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  if (loading) {
    return (
      <Card className="border-border/20 backdrop-blur-sm" style={{ background: 'var(--gradient-card)' }}>
        <CardContent className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-accent" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/20 backdrop-blur-sm" style={{ background: 'var(--gradient-card)' }}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-foreground flex items-center gap-2">
              <Video className="h-5 w-5" />
              Your Videos
            </CardTitle>
            <CardDescription className="text-muted-foreground">
              All your generated videos
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {videos.length === 0 ? (
            <div className="text-center py-8">
              <Video className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No videos generated yet</p>
            </div>
          ) : (
            <>
              {videos.map((video) => (
                <div key={video.id} className="p-4 rounded-lg border border-border/30 bg-background/20 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <Video className="h-4 w-4 text-accent flex-shrink-0" />
                      <p className="font-medium text-foreground text-sm md:text-base line-clamp-2 leading-tight">
                        {video.caption}
                      </p>
                    </div>
                    <Badge variant={getStatusColor(video.status)} className="flex-shrink-0 text-xs">
                      {video.status}
                    </Badge>
                  </div>
                  
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4">
                    <div className="flex flex-col xs:flex-row xs:items-center gap-1 xs:gap-4 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Calendar className="h-3 w-3 flex-shrink-0" />
                        <span className="truncate">Created: {formatDate(video.created_at)}</span>
                      </div>
                      {video.status === 'completed' && video.updated_at && (
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate">Completed: {formatDate(video.updated_at)}</span>
                        </div>
                      )}
                    </div>
                    
                    <div className="flex items-center justify-end gap-2">
                      {video.status === 'completed' && video.video_url && (
                        <>
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => handleDownload(video.video_url!, video.caption)}
                            className="flex items-center gap-2 text-xs px-3 py-1.5 h-auto"
                          >
                            <Download className="h-3 w-3" />
                            <span className="hidden xs:inline">Download</span>
                          </Button>
                          {(!video.posted_to_platforms || (Array.isArray(video.posted_to_platforms) && video.posted_to_platforms.length === 0)) && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handlePostToSocial(video.id)}
                              className="flex items-center gap-2 text-xs px-3 py-1.5 h-auto"
                            >
                              <Share2 className="h-3 w-3" />
                              <span className="hidden xs:inline">Post to Social</span>
                            </Button>
                          )}
                        </>
                      )}
                      
                      {(video.status === 'pending' || video.status === 'processing') && (
                        <Badge variant="secondary" className="px-2 py-1 text-xs">
                          Processing...
                        </Badge>
                      )}
                      
                      {video.status === 'failed' && (
                        <Badge variant="destructive" className="px-2 py-1 text-xs">
                          Failed
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              
              {/* Load More Button */}
              {videos.length === 5 && !showMore && (
                <div className="text-center pt-4">
                  <Button
                    variant="outline"
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                    className="flex items-center gap-2"
                  >
                    {loadingMore ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary" />
                    ) : null}
                    {loadingMore ? 'Loading...' : 'Load More (5 more)'}
                  </Button>
                  <p className="text-xs text-muted-foreground mt-2">
                    Showing 5 recent videos • Max 10 videos are kept
                  </p>
                </div>
              )}
              
              {videos.length === 10 && (
                <div className="text-center pt-2">
                  <p className="text-xs text-muted-foreground">
                    Showing all 10 videos • Older videos are automatically cleaned up
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
};