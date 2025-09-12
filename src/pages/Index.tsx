import { AuthProvider } from '@/hooks/useAuth';
import { Header } from '@/components/Header';
import { VideoGenerator } from '@/components/VideoGenerator';
import ugcVideoLogo from '@/assets/ugc-video-logo.jpg';

const Index = () => {
  return (
    <AuthProvider>
      <div className="min-h-screen bg-background">
        <Header />
        
        {/* Hero Section */}
        <section className="relative py-20 px-4">
          <div className="absolute inset-0 bg-gradient-primary opacity-5" />
          <div className="container relative z-10 text-center">
            {/* Logo */}
            <div className="mb-8 flex justify-center">
              <img 
                src={ugcVideoLogo} 
                alt="UGC Video Generator" 
                className="h-16 md:h-20 object-contain"
              />
            </div>
            <h1 className="text-4xl md:text-6xl font-bold mb-6">
              <span className="bg-gradient-primary bg-clip-text text-transparent">
                UGC Video Generator
              </span>
            </h1>
            <p className="text-xl md:text-2xl text-muted-foreground mb-8 max-w-3xl mx-auto">
              Transform any product image into a viral promotional video. Create engaging UGC content that drives sales and boosts your brand visibility.
            </p>
            <div className="flex flex-wrap justify-center gap-4 text-sm text-muted-foreground">
              <span>✨ AI-Powered Generation</span>
              <span>🚀 Viral-Ready Content</span>
              <span>💰 Affordable Pricing</span>
              <span>⚡ Quick Turnaround</span>
            </div>
          </div>
        </section>

        {/* Main Content */}
        <section className="py-16 px-4">
          <div className="container">
            <VideoGenerator />
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t py-8 px-4">
          <div className="container text-center text-sm text-muted-foreground">
            <p>&copy; 2024 UGC Video Generator. All rights reserved.</p>
            <p className="mt-2">Contact us on WhatsApp: 9561620042</p>
          </div>
        </footer>
      </div>
    </AuthProvider>
  );
};

export default Index;
