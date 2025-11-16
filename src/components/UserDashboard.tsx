import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Coins, Video, Calendar, TrendingUp, Image } from 'lucide-react';
import { VideoHistory } from './VideoHistory';
import { SocialMediaConnections } from './SocialMediaConnections';
import { PendingSocialPosts } from './PendingSocialPosts';
import { AffiliateTab } from './AffiliateTab';

interface UserProfile {
  credits: number;
  email: string;
  full_name: string;
}

interface CreditTransaction {
  id: string;
  type: 'purchase' | 'deduction';
  amount: number;
  description: string;
  created_at: string;
  package_type?: string;
}

interface VideoGeneration {
  id: string;
  status: string;
  created_at: string;
  caption: string;
}

interface ImageGeneration {
  id: string;
  status: string;
  created_at: string;
  prompt: string;
  mode: string;
}

export const UserDashboard = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [videoGenerations, setVideoGenerations] = useState<VideoGeneration[]>([]);
  const [imageGenerations, setImageGenerations] = useState<ImageGeneration[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchUserData();
      
      // Set up real-time subscriptions for video_generations and image_generations
      const channel = supabase
        .channel('generations_changes')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'video_generations',
            filter: `user_id=eq.${user.id}`
          },
          (payload) => {
            console.log('Video generation update received:', payload);
            fetchUserData();
          }
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'image_generations',
            filter: `user_id=eq.${user.id}`
          },
          (payload) => {
            console.log('Image generation update received:', payload);
            fetchUserData();
          }
        )
        .subscribe();

      // Also set up polling every 30 seconds to catch any missed updates
      const pollInterval = setInterval(() => {
        fetchUserData();
      }, 30000);

      return () => {
        supabase.removeChannel(channel);
        clearInterval(pollInterval);
      };
    }
  }, [user]);

  const fetchUserData = async () => {
    try {
      // Fetch user profile with credits
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('credits, email, full_name')
        .eq('user_id', user!.id)
        .single();

      if (profileError) throw profileError;
      setProfile(profileData);

      // Fetch recent credit transactions
      const { data: transactionsData, error: transactionsError } = await supabase
        .from('credit_transactions')
        .select('*')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(10);

      if (transactionsError) throw transactionsError;
      setTransactions((transactionsData || []) as CreditTransaction[]);

      // Fetch recent video generations
      const { data: videosData, error: videosError } = await supabase
        .from('video_generations')
        .select('id, status, created_at, caption')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(10);

      if (videosError) throw videosError;
      setVideoGenerations(videosData || []);

      // Fetch recent image generations
      const { data: imagesData, error: imagesError } = await supabase
        .from('image_generations')
        .select('id, status, created_at, prompt, mode')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(10);

      if (imagesError) throw imagesError;
      setImageGenerations(imagesData || []);
    } catch (error) {
      console.error('Error fetching user data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-accent" />
      </div>
    );
  }

  const totalCreditsUsed = transactions
    .filter(t => t.type === 'deduction')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalCreditsPurchased = transactions
    .filter(t => t.type === 'purchase')
    .reduce((sum, t) => sum + t.amount, 0);

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-foreground mb-2">Dashboard</h2>
        <p className="text-muted-foreground">Welcome back, {profile?.full_name || profile?.email}</p>
        <p className="text-sm text-muted-foreground mt-2">Contact us on WhatsApp: 9561620042</p>
      </div>

      {/* Tabs for Dashboard Sections */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="affiliate">Affiliate</TabsTrigger>
          <TabsTrigger value="social">Social Media</TabsTrigger>
          <TabsTrigger value="pending">Pending Posts</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Stats Overview */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card className="border-border/20 backdrop-blur-sm" style={{ background: 'var(--gradient-card)' }}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Available Balance</CardTitle>
            <Coins className="h-4 w-4 text-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">₹{profile?.credits || 0}</div>
          </CardContent>
        </Card>

        <Card className="border-border/20 backdrop-blur-sm" style={{ background: 'var(--gradient-card)' }}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Videos Generated</CardTitle>
            <Video className="h-4 w-4 text-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{videoGenerations.length}</div>
          </CardContent>
        </Card>

        <Card className="border-border/20 backdrop-blur-sm" style={{ background: 'var(--gradient-card)' }}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Images Generated</CardTitle>
            <Image className="h-4 w-4 text-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{imageGenerations.length}</div>
          </CardContent>
        </Card>

        <Card className="border-border/20 backdrop-blur-sm" style={{ background: 'var(--gradient-card)' }}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Recharged</CardTitle>
            <TrendingUp className="h-4 w-4 text-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">₹{totalCreditsPurchased}</div>
          </CardContent>
        </Card>

        <Card className="border-border/20 backdrop-blur-sm" style={{ background: 'var(--gradient-card)' }}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Spent</CardTitle>
            <Calendar className="h-4 w-4 text-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">₹{totalCreditsUsed}</div>
          </CardContent>
        </Card>
      </div>

      {/* Video History */}
      <VideoHistory />

      {/* Recent Activity */}
      <div className="grid md:grid-cols-3 gap-6">
        {/* Recent Transactions */}
        <Card className="border-border/20 backdrop-blur-sm" style={{ background: 'var(--gradient-card)' }}>
          <CardHeader>
            <CardTitle className="text-foreground">Recent Transactions</CardTitle>
            <CardDescription className="text-muted-foreground">Your latest activity</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {transactions.length === 0 ? (
                <p className="text-muted-foreground text-sm">No transactions yet</p>
              ) : (
                transactions.slice(0, 5).map((transaction) => (
                  <div key={transaction.id} className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className={`h-2 w-2 rounded-full ${
                        transaction.type === 'purchase' ? 'bg-green-500' : 'bg-red-500'
                      }`} />
                      <div>
                        <p className="text-sm font-medium text-foreground">{transaction.description}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(transaction.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <Badge variant={transaction.type === 'purchase' ? 'default' : 'secondary'}>
                      {transaction.type === 'purchase' ? '+' : '-'}₹{transaction.amount}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent Videos */}
        <Card className="border-border/20 backdrop-blur-sm" style={{ background: 'var(--gradient-card)' }}>
          <CardHeader>
            <CardTitle className="text-foreground">Recent Videos</CardTitle>
            <CardDescription className="text-muted-foreground">Your latest video generations</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {videoGenerations.length === 0 ? (
                <p className="text-muted-foreground text-sm">No videos generated yet</p>
              ) : (
                videoGenerations.slice(0, 5).map((video) => (
                  <div key={video.id} className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center space-x-2 min-w-0 flex-1">
                        <Video className="h-4 w-4 text-accent flex-shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground line-clamp-2 leading-tight">
                            {video.caption}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {new Date(video.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <Badge 
                        variant={
                          video.status === 'completed' ? 'default' :
                          video.status === 'pending' ? 'secondary' : 'destructive'
                        }
                        className="flex-shrink-0 text-xs"
                      >
                        {video.status}
                      </Badge>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent Images */}
        <Card className="border-border/20 backdrop-blur-sm" style={{ background: 'var(--gradient-card)' }}>
          <CardHeader>
            <CardTitle className="text-foreground">Recent Images</CardTitle>
            <CardDescription className="text-muted-foreground">Your latest image generations</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {imageGenerations.length === 0 ? (
                <p className="text-muted-foreground text-sm">No images generated yet</p>
              ) : (
                imageGenerations.slice(0, 5).map((image) => (
                  <div key={image.id} className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center space-x-2 min-w-0 flex-1">
                        <Image className="h-4 w-4 text-accent flex-shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground line-clamp-2 leading-tight">
                            {image.prompt}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {new Date(image.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <Badge 
                        variant={
                          image.status === 'completed' ? 'default' :
                          image.status === 'pending' ? 'secondary' : 'destructive'
                        }
                        className="flex-shrink-0 text-xs"
                      >
                        {image.status}
                      </Badge>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
        </TabsContent>

        <TabsContent value="affiliate">
          <AffiliateTab />
        </TabsContent>

        <TabsContent value="social">
          <SocialMediaConnections />
        </TabsContent>

        <TabsContent value="pending">
          <PendingSocialPosts />
        </TabsContent>
      </Tabs>
    </div>
  );
};