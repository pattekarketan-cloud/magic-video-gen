import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { SocialPostDialog } from "./SocialPostDialog";

interface PendingVideo {
  id: string;
  video_url: string;
  caption: string;
  created_at: string;
}

export const PendingSocialPosts = () => {
  const [pendingVideos, setPendingVideos] = useState<PendingVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVideo, setSelectedVideo] = useState<PendingVideo | null>(null);
  const [showDialog, setShowDialog] = useState(false);

  useEffect(() => {
    fetchPendingVideos();
  }, []);

  const fetchPendingVideos = async () => {
    try {
      const { data, error } = await supabase
        .from("video_generations")
        .select("id, video_url, caption, created_at")
        .eq("status", "completed")
        .eq("post_to_social", true)
        .eq("post_immediately", false)
        .is("posted_to_platforms", null)
        .order("created_at", { ascending: false })
        .limit(5);

      if (error) throw error;
      setPendingVideos(data || []);
    } catch (error: any) {
      console.error("Error fetching pending videos:", error);
      toast.error("Failed to load pending posts");
    } finally {
      setLoading(false);
    }
  };

  const handlePostClick = (video: PendingVideo) => {
    setSelectedVideo(video);
    setShowDialog(true);
  };

  const handlePost = async (data: { title: string; description: string; tags: string[] }) => {
    if (!selectedVideo) return;

    try {
      const { data: result, error } = await supabase.functions.invoke("post-to-social", {
        body: { 
          videoId: selectedVideo.id,
          title: data.title,
          description: data.description,
          tags: data.tags,
        },
      });

      if (error) throw error;

      // Show detailed success message
      if (result?.platforms && result.platforms.length > 0) {
        const platformNames = result.platforms.join(', ');
        if (result.failedPlatforms && result.failedPlatforms.length > 0) {
          const failedNames = result.failedPlatforms.map((f: any) => f.platform).join(', ');
          toast.success(`Posted to ${platformNames}`, {
            description: `Failed to post to: ${failedNames}`
          });
        } else {
          toast.success(`Successfully posted to ${platformNames}!`);
        }
      } else {
        toast.success("Video posted to social media!");
      }
      
      fetchPendingVideos();
    } catch (error: any) {
      console.error("Error posting to social:", error);
      toast.error(error.message || "Failed to post video");
    }
  };

  const handleSkip = async (videoId: string) => {
    try {
      const { error } = await supabase
        .from("video_generations")
        .update({ post_to_social: false })
        .eq("id", videoId);

      if (error) throw error;

      toast.success("Post skipped");
      fetchPendingVideos();
    } catch (error: any) {
      console.error("Error skipping post:", error);
      toast.error("Failed to skip post");
    }
  };

  if (loading) {
    return <div className="text-center py-8">Loading...</div>;
  }

  if (pendingVideos.length === 0) {
    return (
      <Card className="p-6">
        <p className="text-center text-muted-foreground">
          No pending social media posts
        </p>
      </Card>
    );
  }

  return (
    <>
      <Card className="p-6">
        <h2 className="text-2xl font-bold mb-6">Pending Social Media Posts</h2>

        <div className="space-y-4">
          {pendingVideos.map((video) => (
            <div
              key={video.id}
              className="border rounded-lg p-4 flex items-start gap-4"
            >
              <video
                src={video.video_url}
                className="w-32 h-32 object-cover rounded"
                controls
              />
              <div className="flex-1">
                <p className="font-semibold mb-2">Most recent video</p>
                <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                  {video.caption}
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => handlePostClick(video)}
                  >
                    Post to Social
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleSkip(video.id)}
                  >
                    Skip
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <SocialPostDialog
        open={showDialog}
        onOpenChange={setShowDialog}
        onPost={handlePost}
        defaultCaption={selectedVideo?.caption}
      />
    </>
  );
};
