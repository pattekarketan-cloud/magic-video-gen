import { useState, useEffect } from 'react';
import { VideoGenerator } from '@/components/VideoGenerator';
import { ImageGenerator } from '@/components/ImageGenerator';
import { UserDashboard } from '@/components/UserDashboard';
import { CreditPurchase } from '@/components/CreditPurchase';
import { PasswordResetForm } from '@/components/PasswordResetForm';
import { GenerationShowcase } from '@/components/GenerationShowcase';
import { AuthDialog } from '@/components/AuthDialog';
import { MobileAppLayout } from '@/components/MobileAppLayout';
import { AppDownloadBanner } from '@/components/AppDownloadBanner';
import { AppDownloadNotification } from '@/components/AppDownloadNotification';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { Link, useNavigate } from 'react-router-dom';
import { Video, Image, Mic, Link as LinkIcon, ChevronRight, Sparkles } from 'lucide-react';

const Index = () => {
  const navigate = useNavigate();
  const { user, isPasswordReset, clearPasswordReset } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('video');
  const [authDialogOpen, setAuthDialogOpen] = useState(false);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const referralCode = urlParams.get('ref');
    
    if (referralCode && !user) {
      setAuthDialogOpen(true);
    }
  }, [user]);

  const hasReferralCode = () => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('ref') !== null;
  };

  const handleTabChange = (tab: string) => {
    if (tab === 'audio') {
      navigate('/audio-to-video');
      return;
    }
    if (tab === 'link') {
      navigate('/link-to-video');
      return;
    }
    setActiveTab(tab);
  };

  if (isPasswordReset) {
    return <PasswordResetForm onComplete={clearPasswordReset} />;
  }

  const renderContent = () => {
    if (!user) {
      return (
        <div className="px-4 py-6">
          {/* Welcome Card */}
          <div className="rounded-2xl bg-gradient-to-br from-primary/20 via-accent/10 to-transparent p-6 mb-6 border border-primary/20">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="h-5 w-5 text-primary" />
              <span className="text-sm font-medium text-primary">AI Powered</span>
            </div>
            <h1 className="text-2xl font-bold text-foreground mb-2">
              UGC AI Agent
            </h1>
            <p className="text-muted-foreground text-sm mb-4">
              Transform your images into engaging video content with AI
            </p>
            <Button 
              onClick={() => setAuthDialogOpen(true)} 
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl h-12"
            >
              Get Started Free
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>

          {/* Feature Cards */}
          <div className="grid grid-cols-2 gap-3 mb-6">
            {[
              { icon: Video, label: 'Video Gen', desc: 'Image to Video' },
              { icon: Image, label: 'Image Gen', desc: 'AI Images' },
              { icon: Mic, label: 'Audio Video', desc: 'Voice Sync' },
              { icon: LinkIcon, label: 'Link Video', desc: 'URL to Video' },
            ].map((feature) => (
              <div
                key={feature.label}
                className="p-4 rounded-xl bg-card border border-border/50 hover:border-primary/30 transition-all"
              >
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center mb-3">
                  <feature.icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="font-semibold text-foreground text-sm">{feature.label}</h3>
                <p className="text-xs text-muted-foreground">{feature.desc}</p>
              </div>
            ))}
          </div>

          {/* Showcase */}
          <GenerationShowcase />

          {/* App Download Banner */}
          <div className="mt-6">
            <AppDownloadBanner />
          </div>

          {/* Footer Links */}
          <div className="mt-8 pt-6 border-t border-border/30">
            <div className="flex flex-wrap justify-center gap-4 text-xs text-muted-foreground mb-4">
              <Link to="/about" className="hover:text-foreground transition-colors">About</Link>
              <Link to="/pricing" className="hover:text-foreground transition-colors">Pricing</Link>
              <Link to="/contact" className="hover:text-foreground transition-colors">Contact</Link>
              <Link to="/privacy-policy" className="hover:text-foreground transition-colors">Privacy</Link>
              <Link to="/terms-and-conditions" className="hover:text-foreground transition-colors">Terms</Link>
              <Link to="/refund-policy" className="hover:text-foreground transition-colors">Refunds</Link>
            </div>
            <p className="text-center text-xs text-muted-foreground">
              © 2025 UGC AI. All rights reserved.
            </p>
          </div>
        </div>
      );
    }

    // Logged in user content
    switch (activeTab) {
      case 'video':
        return (
          <div className="px-4 py-4">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-foreground">Video Generation</h2>
              <p className="text-sm text-muted-foreground">Create videos from images</p>
            </div>
            <VideoGenerator />
          </div>
        );
      case 'image':
        return (
          <div className="px-4 py-4">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-foreground">Image Generation</h2>
              <p className="text-sm text-muted-foreground">Create AI-powered images</p>
            </div>
            <ImageGenerator />
          </div>
        );
      case 'dashboard':
        return (
          <div className="px-4 py-4">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-foreground">History</h2>
              <p className="text-sm text-muted-foreground">Your generated content</p>
            </div>
            <UserDashboard />
          </div>
        );
      case 'credits':
        return (
          <div className="px-4 py-4">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-foreground">Wallet</h2>
              <p className="text-sm text-muted-foreground">Recharge your credits</p>
            </div>
            <CreditPurchase />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <>
      <AppDownloadNotification />
      <MobileAppLayout activeTab={activeTab} onTabChange={handleTabChange}>
        {renderContent()}
      </MobileAppLayout>
      
      <AuthDialog
        open={authDialogOpen} 
        onOpenChange={setAuthDialogOpen}
        defaultTab={hasReferralCode() ? 'signup' : 'signin'}
      />
    </>
  );
};

export default Index;
