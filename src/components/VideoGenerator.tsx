import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from '@/hooks/useAuth';
import { toast } from '@/hooks/use-toast';
import { Upload, Sparkles, Clock, Download, MessageCircle } from 'lucide-react';
import { Alert, AlertDescription } from "@/components/ui/alert";

export const VideoGenerator = () => {
  const { user } = useAuth();
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 20 * 1024 * 1024) { // 20MB limit
        toast({
          title: "File Too Large",
          description: "Please select an image file smaller than 20MB",
          variant: "destructive",
        });
        return;
      }
      setImageFile(file);
    }
  };

  const handleGenerateVideo = async () => {
    if (!user) {
      toast({
        title: "Authentication Required",
        description: "Please sign in to generate videos",
        variant: "destructive",
      });
      return;
    }

    if (!imageFile || !caption.trim()) {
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
      amount: 10000, // ₹100 in paise
      currency: 'INR',
      name: 'UGC Video Generator',
      description: 'AI Video Generation Service',
      handler: function (response: any) {
        // Payment successful, start video generation
        startVideoGeneration();
      },
      prefill: {
        email: user.email,
      },
      theme: {
        color: '#3b82f6'
      }
    };

    const razorpay = new (window as any).Razorpay(options);
    razorpay.open();
  };

  const startVideoGeneration = () => {
    setIsProcessing(true);
    setCountdown(300); // 5 minutes in seconds
    
    // Start countdown
    const interval = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          setIsProcessing(false);
          // Show contact message if no response after 5 minutes
          toast({
            title: "Processing Taking Longer",
            description: "Please contact us on WhatsApp: 9561620042. Sorry for the inconvenience.",
            duration: 10000,
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    // Simulate webhook response after 30 seconds (for demo)
    setTimeout(() => {
      if (countdown > 0) {
        clearInterval(interval);
        setIsProcessing(false);
        setCountdown(0);
        setVideoUrl("https://example.com/generated-video.mp4"); // Mock URL
        toast({
          title: "Video Generated!",
          description: "Your UGC video is ready for download",
        });
      }
    }, 30000);

    toast({
      title: "Payment Successful",
      description: "Your video is being generated. Please wait...",
    });
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleDownload = () => {
    if (videoUrl) {
      // In a real app, this would download the actual video file
      const link = document.createElement('a');
      link.href = videoUrl;
      link.download = 'ugc-video.mp4';
      link.click();
      
      toast({
        title: "Download Started",
        description: "Your video is being downloaded",
      });
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Language Information */}
      <Alert>
        <Sparkles className="h-4 w-4" />
        <AlertDescription>
          <strong>Language Support:</strong> For Hindi or other language videos, please mention the language in your caption prompt (e.g., "Hindi mein product ka promotion karo"). By default, videos are generated in English.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Upload className="h-5 w-5" />
            <span>Upload Product Image</span>
          </CardTitle>
          <CardDescription>
            Upload an image of your product to create a viral UGC promotional video
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="image-upload">Product Image</Label>
            <Input
              id="image-upload"
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              disabled={isProcessing}
            />
            {imageFile && (
              <p className="text-sm text-muted-foreground">
                Selected: {imageFile.name}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="caption">Video Caption/Script</Label>
            <Textarea
              id="caption"
              placeholder="Enter your video caption or script here. Describe how you want to promote your product..."
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              disabled={isProcessing}
              rows={4}
            />
          </div>

          {isProcessing && (
            <div className="flex items-center justify-center space-x-4 p-6 bg-muted rounded-lg">
              <Clock className="h-5 w-5 animate-pulse text-primary" />
              <div className="text-center">
                <p className="font-medium">Generating your video...</p>
                <p className="text-sm text-muted-foreground">
                  Time remaining: {formatTime(countdown)}
                </p>
              </div>
            </div>
          )}

          {videoUrl && (
            <div className="flex items-center justify-center space-x-4 p-6 bg-accent/10 rounded-lg">
              <Download className="h-5 w-5 text-accent" />
              <div className="text-center">
                <p className="font-medium text-accent">Video Ready!</p>
                <Button onClick={handleDownload} className="mt-2">
                  <Download className="mr-2 h-4 w-4" />
                  Download Video
                </Button>
              </div>
            </div>
          )}

          <Button 
            onClick={handleGenerateVideo} 
            className="w-full" 
            size="lg"
            disabled={isProcessing || !user}
          >
            <Sparkles className="mr-2 h-4 w-4" />
            {isProcessing ? 'Generating Video...' : 'Generate Video (₹100)'}
          </Button>

          {!user && (
            <p className="text-sm text-center text-muted-foreground">
              Please sign in to generate videos
            </p>
          )}
        </CardContent>
      </Card>

      {/* Contact Information */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-center space-x-2 text-sm text-muted-foreground">
            <MessageCircle className="h-4 w-4" />
            <span>Need help? Contact us on WhatsApp: 9561620042</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};