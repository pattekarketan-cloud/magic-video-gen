import { useState, useEffect } from 'react';
import { Header } from '@/components/Header';
import { VideoGenerator } from '@/components/VideoGenerator';
import { ImageGenerator } from '@/components/ImageGenerator';
import { UserDashboard } from '@/components/UserDashboard';
import { CreditPurchase } from '@/components/CreditPurchase';
import { PasswordResetForm } from '@/components/PasswordResetForm';
import { GenerationShowcase } from '@/components/GenerationShowcase';
import { AuthDialog } from '@/components/AuthDialog';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/hooks/useAuth';
import { Link, useNavigate } from 'react-router-dom';
import { Video, Image, Mic, Link as LinkIcon } from 'lucide-react';


const Index = () => {
  const navigate = useNavigate();
  const { user, isPasswordReset, clearPasswordReset } = useAuth();
  const [activeTab, setActiveTab] = useState<'generator' | 'dashboard' | 'credits'>('generator');
  const [authDialogOpen, setAuthDialogOpen] = useState(false);

  // Check for referral code in URL and show auth dialog for non-authenticated users
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const referralCode = urlParams.get('ref');
    
    if (referralCode && !user) {
      // Automatically open auth dialog when there's a referral code
      setAuthDialogOpen(true);
    }
  }, [user]);

  const hasReferralCode = () => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('ref') !== null;
  };

  // Show password reset form if user clicked on password reset link
  if (isPasswordReset) {
    return <PasswordResetForm onComplete={clearPasswordReset} />;
  }

  return (
    <div className="min-h-screen bg-gradient-hero flex flex-col">
      <Header />
      
      {/* Hero Section */}
      <section className="flex-1 flex flex-col items-center justify-center px-4 py-12">
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold mb-4 text-foreground">
            UGC AI Agent
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
            Transform your images and captions into engaging video content with the power of AI
          </p>
        </div>
        
        {/* Navigation Tabs */}
        {user && (
          <div className="flex space-x-4 mb-8">
            <Button
              variant={activeTab === 'generator' ? 'default' : 'outline'}
              onClick={() => setActiveTab('generator')}
              className="px-6 py-2"
            >
              Generator
            </Button>
            <Button
              variant={activeTab === 'dashboard' ? 'default' : 'outline'}
              onClick={() => setActiveTab('dashboard')}
              className="px-6 py-2"
            >
              Dashboard
            </Button>
            <Button
              variant={activeTab === 'credits' ? 'default' : 'outline'}
              onClick={() => setActiveTab('credits')}
              className="px-6 py-2"
            >
              Recharge Now
            </Button>
          </div>
        )}
        
        {/* Content */}
        <div className="w-full max-w-7xl">
          {user ? (
            <>
              {activeTab === 'generator' && (
                <Tabs defaultValue="video" className="w-full">
                  <TabsList className="flex flex-wrap justify-center gap-2 md:grid md:grid-cols-4 mb-8 h-auto p-2">
                    <TabsTrigger value="video" className="flex items-center gap-2 text-xs md:text-sm px-3 py-2 whitespace-nowrap">
                      <Video className="h-4 w-4 shrink-0" />
                      <span className="hidden sm:inline">Video Generation</span>
                      <span className="sm:hidden">Video</span>
                    </TabsTrigger>
                    <TabsTrigger value="image" className="flex items-center gap-2 text-xs md:text-sm px-3 py-2 whitespace-nowrap">
                      <Image className="h-4 w-4 shrink-0" />
                      <span className="hidden sm:inline">Image Generation</span>
                      <span className="sm:hidden">Image</span>
                    </TabsTrigger>
                    <TabsTrigger value="audio-video" className="flex items-center gap-2 text-xs md:text-sm px-3 py-2 whitespace-nowrap" onClick={() => navigate('/audio-to-video')}>
                      <Mic className="h-4 w-4 shrink-0" />
                      <span className="hidden sm:inline">Audio to Video</span>
                      <span className="sm:hidden">Audio</span>
                    </TabsTrigger>
                    <TabsTrigger value="link-video" className="flex items-center gap-2 text-xs md:text-sm px-3 py-2 whitespace-nowrap" onClick={() => navigate('/link-to-video')}>
                      <LinkIcon className="h-4 w-4 shrink-0" />
                      <span className="hidden sm:inline">Link to Video</span>
                      <span className="sm:hidden">Link</span>
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value="video" className="w-full">
                    <VideoGenerator />
                  </TabsContent>
                  <TabsContent value="image" className="w-full">
                    <ImageGenerator />
                  </TabsContent>
                </Tabs>
              )}
              {activeTab === 'dashboard' && <UserDashboard />}
              {activeTab === 'credits' && <CreditPurchase />}
            </>
          ) : (
            <>
              <div className="text-center mb-8 p-6 bg-card/50 rounded-lg border border-border/50">
                <h2 className="text-2xl font-semibold mb-3">Create Your Free Account</h2>
                <p className="text-muted-foreground mb-4">Sign up now to start generating amazing content with AI</p>
                <Button onClick={() => setAuthDialogOpen(true)} size="lg" className="bg-accent hover:bg-accent/90">
                  Get Started - It's Free!
                </Button>
              </div>
              <Tabs defaultValue="video" className="w-full">
                <TabsList className="flex flex-wrap justify-center gap-2 md:grid md:grid-cols-4 mb-8 h-auto p-2">
                  <TabsTrigger value="video" className="flex items-center gap-2 text-xs md:text-sm px-3 py-2 whitespace-nowrap">
                    <Video className="h-4 w-4 shrink-0" />
                    <span className="hidden sm:inline">Video Generation</span>
                    <span className="sm:hidden">Video</span>
                  </TabsTrigger>
                  <TabsTrigger value="image" className="flex items-center gap-2 text-xs md:text-sm px-3 py-2 whitespace-nowrap">
                    <Image className="h-4 w-4 shrink-0" />
                    <span className="hidden sm:inline">Image Generation</span>
                    <span className="sm:hidden">Image</span>
                  </TabsTrigger>
                  <TabsTrigger value="audio-video" className="flex items-center gap-2 text-xs md:text-sm px-3 py-2 whitespace-nowrap" onClick={() => navigate('/audio-to-video')}>
                    <Mic className="h-4 w-4 shrink-0" />
                    <span className="hidden sm:inline">Audio to Video</span>
                    <span className="sm:hidden">Audio</span>
                  </TabsTrigger>
                  <TabsTrigger value="link-video" className="flex items-center gap-2 text-xs md:text-sm px-3 py-2 whitespace-nowrap" onClick={() => navigate('/link-to-video')}>
                    <LinkIcon className="h-4 w-4 shrink-0" />
                    <span className="hidden sm:inline">Link to Video</span>
                    <span className="sm:hidden">Link</span>
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="video" className="w-full">
                  <VideoGenerator />
                </TabsContent>
                <TabsContent value="image" className="w-full">
                  <ImageGenerator />
                </TabsContent>
              </Tabs>
            </>
          )}
        </div>
      </section>
      
      <AuthDialog 
        open={authDialogOpen} 
        onOpenChange={setAuthDialogOpen}
        defaultTab={hasReferralCode() ? 'signup' : 'signin'}
      />

      {/* Showcase Section */}
      <GenerationShowcase />

      {/* Footer */}
      <footer className="border-t py-8 px-4">
        <div className="container text-center text-sm text-muted-foreground">
          <div className="flex flex-wrap justify-center items-center gap-6 mb-4">
            <Link to="/about" className="hover:text-foreground transition-colors">
              About Us
            </Link>
            <Link to="/pricing" className="hover:text-foreground transition-colors">
              Pricing
            </Link>
            <Link to="/contact" className="hover:text-foreground transition-colors">
              Contact Us
            </Link>
            <Link to="/privacy-policy" className="hover:text-foreground transition-colors">
              Privacy Policy
            </Link>
            <Link to="/terms-and-conditions" className="hover:text-foreground transition-colors">
              Terms and Conditions
            </Link>
            <Link to="/refund-policy" className="hover:text-foreground transition-colors">
              Refund and Cancellation Policy
            </Link>
          </div>
          <p>&copy; 2025 UGC Video Generator. All rights reserved.</p>
        </div>
      </footer>

    </div>
  );
};


export default Index;
