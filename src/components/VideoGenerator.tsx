import { useState, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from '@/hooks/useAuth';
import { toast } from '@/hooks/use-toast';
import { Upload, Video, MessageSquare } from 'lucide-react';

export const VideoGenerator = () => {
  const { user } = useAuth();
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      if (file.size > 10 * 1024 * 1024) { // 10MB limit
        toast({
          title: "File too large",
          description: "Please select an image under 10MB",
          variant: "destructive",
        });
        return;
      }
      setSelectedImage(file);
    }
  };

  const handleGenerate = async () => {
    if (!user) {
      toast({
        title: "Authentication Required",
        description: "Please sign in to generate videos",
        variant: "destructive",
      });
      return;
    }

    if (!selectedImage || !caption.trim()) {
      toast({
        title: "Missing Information",
        description: "Please upload an image and enter a caption",
        variant: "destructive",
      });
      return;
    }

    // Initialize Razorpay payment
    const options = {
      key: 'rzp_live_yySVye2tEem4hF',
      amount: 0, // Free for now
      currency: 'INR',
      name: 'UGC AI Agent',
      description: 'AI Video Generation Service',
      handler: function (response: any) {
        // Payment successful, start video generation
        startVideoGeneration();
      },
      prefill: {
        email: user.email,
      },
      theme: {
        color: '#8b5cf6'
      }
    };

    startVideoGeneration(); // Skip payment for free version
  };

  const startVideoGeneration = () => {
    setIsGenerating(true);
    
    // Simulate video generation
    setTimeout(() => {
      setIsGenerating(false);
      toast({
        title: "Video Generated!",
        description: "Your UGC video is ready. Contact us on WhatsApp: 9561620042 to receive it.",
        duration: 10000,
      });
    }, 3000);

    toast({
      title: "Processing Started",
      description: "Your video is being generated. Please wait...",
    });
  };

  return (
    <div className="w-full">
      <div className="bg-gradient-card rounded-2xl p-6 shadow-xl border border-border/20 backdrop-blur-sm">
        <div className="space-y-6">
          {/* Image Upload Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold flex items-center gap-2 text-foreground">
              <Upload className="h-5 w-5" />
              Upload Your Image
            </h3>
            
            <div 
              className="border-2 border-dashed border-border/30 rounded-xl p-12 text-center hover:border-accent/50 transition-colors cursor-pointer bg-background/10"
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="flex flex-col items-center gap-4">
                <Upload className="h-8 w-8 text-muted-foreground" />
                <div>
                  <p className="font-medium text-foreground">Drag and drop your image here, or click to browse</p>
                  <p className="text-sm text-muted-foreground mt-1">Supports JPG, PNG, GIF up to 10MB</p>
                  <p className="text-xs text-muted-foreground mt-1">Please login first to upload images</p>
                </div>
              </div>
            </div>
            
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileSelect}
              className="hidden"
            />
            
            {selectedImage && (
              <p className="text-sm text-muted-foreground">
                Selected: {selectedImage.name}
              </p>
            )}
          </div>

          {/* Caption Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold flex items-center gap-2 text-foreground">
              <MessageSquare className="h-5 w-5" />
              Add Your Caption
            </h3>
            <Textarea
              placeholder="Write an engaging caption for your video..."
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="min-h-24 resize-none bg-background/20 border-border/30 text-foreground placeholder:text-muted-foreground"
              maxLength={500}
            />
            <div className="text-right text-sm text-muted-foreground">
              {caption.length}/500
            </div>
          </div>

          {/* Generate Button */}
          <Button 
            onClick={handleGenerate}
            disabled={isGenerating || !selectedImage || !caption.trim()}
            className="w-full h-12 text-lg font-semibold bg-accent hover:bg-accent/90 text-accent-foreground"
            size="lg"
          >
            {isGenerating ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2" />
                Generating Video...
              </>
            ) : (
              <>
                <Video className="mr-2 h-5 w-5" />
                Generate Video for Free
              </>
            )}
          </Button>
          <p className="text-center text-sm text-muted-foreground mt-2">
            Please login to continue
          </p>
        </div>
      </div>
    </div>
  );
};