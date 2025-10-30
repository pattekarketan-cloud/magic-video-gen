import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Facebook, Instagram, Youtube, Unplug } from "lucide-react";

interface SocialConnection {
  id: string;
  platform: string;
  platform_username: string | null;
  connected_at: string;
}

export const SocialMediaConnections = () => {
  const [connections, setConnections] = useState<SocialConnection[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchConnections();
  }, []);

  const fetchConnections = async () => {
    try {
      const { data, error } = await supabase
        .from("social_media_connections")
        .select("*");

      if (error) throw error;
      setConnections(data || []);
    } catch (error: any) {
      console.error("Error fetching connections:", error);
      toast.error("Failed to load social media connections");
    } finally {
      setLoading(false);
    }
  };

  const handleConnect = async (platform: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please login first");
        return;
      }

      // Redirect to OAuth flow
      const redirectUrl = `${window.location.origin}/social-callback`;
      window.location.href = `https://tfotndzuhrdwpgwtspma.supabase.co/functions/v1/social-oauth-init?platform=${platform}&user_id=${user.id}&redirect_url=${encodeURIComponent(redirectUrl)}`;
    } catch (error: any) {
      console.error("Error connecting:", error);
      toast.error("Failed to connect account");
    }
  };

  const handleDisconnect = async (connectionId: string, platform: string) => {
    try {
      const { error } = await supabase
        .from("social_media_connections")
        .delete()
        .eq("id", connectionId);

      if (error) throw error;

      toast.success(`${platform} account disconnected`);
      fetchConnections();
    } catch (error: any) {
      console.error("Error disconnecting:", error);
      toast.error("Failed to disconnect account");
    }
  };

  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case "facebook":
        return <Facebook className="h-5 w-5" />;
      case "instagram":
        return <Instagram className="h-5 w-5" />;
      case "youtube":
        return <Youtube className="h-5 w-5" />;
      default:
        return null;
    }
  };

  const isConnected = (platform: string) => {
    return connections.some((conn) => conn.platform === platform);
  };

  const getConnection = (platform: string) => {
    return connections.find((conn) => conn.platform === platform);
  };

  if (loading) {
    return <div className="text-center py-8">Loading...</div>;
  }

  return (
    <Card className="p-6">
      <h2 className="text-2xl font-bold mb-4">Connect Social Media Accounts</h2>
      
      <div className="mb-4 p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
        <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
          ⚠️ Important: Please read "Things To Do Before Social Media Connect" section below before clicking any Connect button. Those configurations are mandatory for connection to work!
        </p>
      </div>
      
      <p className="text-muted-foreground mb-6">
        Connect your social media accounts to automatically post your generated videos.
      </p>

      <div className="space-y-4">
        {["facebook", "instagram", "youtube"].map((platform) => {
          const connection = getConnection(platform);
          const connected = isConnected(platform);

          return (
            <div
              key={platform}
              className="flex items-center justify-between p-4 border rounded-lg"
            >
              <div className="flex items-center gap-3">
                {getPlatformIcon(platform)}
                <div>
                  <h3 className="font-semibold capitalize">{platform}</h3>
                  {connected && connection?.platform_username && (
                    <p className="text-sm text-muted-foreground">
                      @{connection.platform_username}
                    </p>
                  )}
                </div>
              </div>

              {connected ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDisconnect(connection!.id, platform)}
                >
                  <Unplug className="h-4 w-4 mr-2" />
                  Disconnect
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => handleConnect(platform)}
                >
                  Connect
                </Button>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-6 p-4 bg-muted rounded-lg">
        <h3 className="font-semibold mb-2">Things To Do Before Social Media Connect:</h3>
        <div className="text-sm text-muted-foreground space-y-4">
          <div>
            <p className="font-medium mb-2">Google Cloud Console (for YouTube):</p>
            <ol className="list-decimal list-inside space-y-2 ml-2 text-xs sm:text-sm">
              <li>Go to Google Cloud Console</li>
              <li>Select your project</li>
              <li>Go to APIs & Services → Credentials</li>
              <li>Edit your OAuth 2.0 Client ID</li>
              <li className="break-words">Add in "Authorized redirect URIs":
                <code className="block mt-1 text-[10px] sm:text-xs bg-background px-2 py-1 rounded break-all overflow-x-auto">
                  https://tfotndzuhrdwpgwtspma.supabase.co/functions/v1/social-oauth-callback
                </code>
              </li>
            </ol>
          </div>
          
          <div>
            <p className="font-medium mb-2">Facebook Developer Console (for Facebook/Instagram):</p>
            <ol className="list-decimal list-inside space-y-2 ml-2 text-xs sm:text-sm">
              <li>Go to Facebook Developers</li>
              <li>Select your app</li>
              <li>Go to Settings → Basic</li>
              <li className="break-words">Add in "App Domains":
                <code className="block mt-1 text-[10px] sm:text-xs bg-background px-2 py-1 rounded break-all overflow-x-auto">
                  tfotndzuhrdwpgwtspma.supabase.co
                </code>
              </li>
              <li>Go to Facebook Login → Settings</li>
              <li className="break-words">Add in "Valid OAuth Redirect URIs":
                <code className="block mt-1 text-[10px] sm:text-xs bg-background px-2 py-1 rounded break-all overflow-x-auto">
                  https://tfotndzuhrdwpgwtspma.supabase.co/functions/v1/social-oauth-callback
                </code>
              </li>
            </ol>
          </div>
          
          <p className="text-xs italic mt-3">After these changes, social media connection will work properly.</p>
        </div>
      </div>

      <div className="mt-6 p-4 bg-muted rounded-lg">
        <h3 className="font-semibold mb-2">Important Notes:</h3>
        <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
          <li>Facebook: Connect your Facebook Page (not personal profile)</li>
          <li>Instagram: Requires a Business or Creator account</li>
          <li>YouTube: Posts videos to your channel</li>
          <li>Accounts remain connected until you disconnect them</li>
        </ul>
      </div>
    </Card>
  );
};
