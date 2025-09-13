import { AuthProvider } from '@/hooks/useAuth';
import { Header } from '@/components/Header';
import { VideoGenerator } from '@/components/VideoGenerator';


const Index = () => {
  return (
    <AuthProvider>
      <div className="min-h-screen bg-gradient-hero flex flex-col">
        <Header />
        
        {/* Hero Section */}
        <section className="flex-1 flex flex-col items-center justify-center px-4 py-12">
          <div className="text-center mb-12">
            <h1 className="text-4xl md:text-5xl font-bold mb-4 text-foreground">
              UGC AI Agent
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
              Transform your images and captions into engaging video content with the power of AI - Completely Free!
            </p>
          </div>
          
          <div className="w-full max-w-md">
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
