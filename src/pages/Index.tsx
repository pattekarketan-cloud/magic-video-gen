import { useState } from 'react';
import { Header } from '@/components/Header';
import { VideoGenerator } from '@/components/VideoGenerator';
import { UserDashboard } from '@/components/UserDashboard';
import { CreditPurchase } from '@/components/CreditPurchase';
import { PasswordResetForm } from '@/components/PasswordResetForm';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { Link } from 'react-router-dom';


const Index = () => {
  const { user, isPasswordReset, clearPasswordReset } = useAuth();
  const [activeTab, setActiveTab] = useState<'generator' | 'dashboard' | 'credits'>('generator');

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
              Buy Credits
            </Button>
          </div>
        )}
        
        {/* Content */}
        <div className="w-full max-w-4xl">
          {user ? (
            <>
              {activeTab === 'generator' && <VideoGenerator />}
              {activeTab === 'dashboard' && <UserDashboard />}
              {activeTab === 'credits' && <CreditPurchase />}
            </>
          ) : (
            <VideoGenerator />
          )}
        </div>
      </section>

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

      {/* Call to Action */}
      <section className="w-full bg-gradient-hero flex flex-col items-center justify-center px-4">
        <div className="w-full max-w-4xl py-8">
          <a
            href="https://aiagentcourses.in/product/ugc-ai-video-agent-10-users-handling-with-website/"
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full bg-primary hover:bg-primary/90 rounded-lg px-8 py-6 text-primary-foreground font-semibold text-lg text-center transition-all duration-300 hover:scale-[1.01] shadow-elegant"
          >
            You Can Buy This Business Model From Us
          </a>
        </div>
      </section>
    </div>
  );
};


export default Index;
