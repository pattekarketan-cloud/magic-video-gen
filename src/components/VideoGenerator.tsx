import { useState, useRef, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from '@/hooks/useAuth';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Upload, Video, MessageSquare, Coins } from 'lucide-react';
import { GenerationTimer } from './GenerationTimer';

interface UserProfile {
  credits: number;
}

export const VideoGenerator = () => {
  const { user } = useAuth();
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [userCredits, setUserCredits] = useState<number>(0);
  const [currentGenerationId, setCurrentGenerationId] = useState<string | null>(null);
  const [showTimer, setShowTimer] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (user) {
      fetchUserCredits();
    }
  }, [user]);

  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, []);

  const fetchUserCredits = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('credits')
        .eq('user_id', user!.id)
        .single();

      if (error) throw error;
      setUserCredits(data?.credits || 0);
    } catch (error) {
      console.error('Error fetching user credits:', error);
    }
  };

  // Compress image to reduce file size
  const compressImage = async (file: File): Promise<File> => {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d')!;
      const img = new Image();
      
      img.onload = () => {
        // Set max dimensions to reduce file size
        const maxWidth = 800;
        const maxHeight = 600;
        
        let { width, height } = img;
        
        if (width > maxWidth) {
          height = (height * maxWidth) / width;
          width = maxWidth;
        }
        
        if (height > maxHeight) {
          width = (width * maxHeight) / height;
          height = maxHeight;
        }
        
        canvas.width = width;
        canvas.height = height;
        
        ctx.drawImage(img, 0, 0, width, height);
        
        canvas.toBlob((blob) => {
          const compressedFile = new File([blob!], file.name, {
            type: 'image/jpeg',
            lastModified: Date.now(),
          });
          resolve(compressedFile);
        }, 'image/jpeg', 0.7); // 70% quality
      };
      
      img.src = URL.createObjectURL(file);
    });
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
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
      
      try {
        // Compress the image before setting it
        const compressedFile = await compressImage(file);
        console.log('Original file size:', file.size, 'Compressed size:', compressedFile.size);
        setSelectedImage(compressedFile);
      } catch (error) {
        console.error('Error compressing image:', error);
        setSelectedImage(file); // Fallback to original file
      }
    }
  };

  const handleGenerate = async () => {
    console.log('Generate button clicked');
    console.log('User:', user);
    console.log('Selected image:', selectedImage);
    console.log('Caption:', caption);
    console.log('User credits:', userCredits);

    if (!user) {
      console.log('No user - authentication required');
      toast({
        title: "Authentication Required",
        description: "Please sign in to generate videos",
        variant: "destructive",
      });
      return;
    }

    if (!selectedImage || !caption.trim()) {
      console.log('Missing information - image or caption');
      toast({
        title: "Missing Information",
        description: "Please upload an image and enter a caption",
        variant: "destructive",
      });
      return;
    }

    if (userCredits < 10) {
      console.log('Insufficient credits');
      toast({
        title: "Insufficient Credits",
        description: "You need at least 10 credits to generate a video. Please purchase credits first.",
        variant: "destructive",
      });
      return;
    }

    console.log('Starting video generation process...');
    setIsGenerating(true);

    try {
      console.log('Deducting credits...');
      // Deduct credits first
      const { error: creditError } = await supabase.rpc('update_user_credits', {
        p_user_id: user.id,
        p_amount: 10,
        p_type: 'deduction',
        p_description: 'Video generation'
      });

      if (creditError) {
        console.error('Credit deduction error:', creditError);
        throw creditError;
      }

      console.log('Credits deducted successfully');
      // Update local credits
      setUserCredits(prev => prev - 10);

      // Record video generation in database first to get ID
      const { data: videoData, error: videoError } = await supabase
        .from('video_generations')
        .insert({
          user_id: user.id,
          caption: caption,
          image_url: selectedImage.name,
          status: 'pending'
        })
        .select()
        .single();

      if (videoError) {
        console.error('Error recording video generation:', videoError);
        throw videoError;
      }

      const generationId = videoData.id;
      setCurrentGenerationId(generationId);

      // Create form data for webhook
      console.log('Creating form data...');
      const formData = new FormData();
      formData.append('image', selectedImage);
      formData.append('caption', caption);
      formData.append('user_id', user.id);
      formData.append('user_email', user.email || '');
      formData.append('generation_id', generationId);

      // Send to webhook
      console.log('Sending data to webhook...');
      const webhookUrl = 'https://tfotndzuhrdwpgwtspma.supabase.co/functions/v1/video-webhook-proxy';
      
      const response = await fetch(webhookUrl, {
        method: 'POST',
        body: formData,
      });

      console.log('Webhook response status:', response.status);

      if (!response.ok) {
        const responseText = await response.text();
        console.error('Webhook error response:', responseText);
        throw new Error(`Webhook failed with status ${response.status}: ${responseText}`);
      }

      const responseData = await response.json();
      console.log('Webhook success response:', responseData);

      // Only set generating to false, keep timer and polling active
      setIsGenerating(false);
      
      // Start timer and polling
      setShowTimer(true);
      startPolling(generationId);

      toast({
        title: "Video Generation Started!",
        description: "Your video is being generated. Please wait while we process it.",
        duration: 5000,
      });

    } catch (error) {
      console.error('Error generating video:', error);
      console.error('Error details:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : null
      });
      
      let errorMessage = "There was an error starting video generation. Your credits have been refunded.";
      
      // Check if it's a file size error
      if (error instanceof Error && (error.message.includes('413') || error.message.includes('Request Entity Too Large'))) {
        errorMessage = "Image file is too large for processing. Please try with a smaller image or different format.";
      }
      
      // Refund credits on error
      try {
        await supabase.rpc('update_user_credits', {
          p_user_id: user.id,
          p_amount: 10,
          p_type: 'purchase',
          p_description: 'Refund for failed generation'
        });
        setUserCredits(prev => prev + 10);
      } catch (refundError) {
        console.error('Error refunding credits:', refundError);
      }

      // Clean up on error
      setIsGenerating(false);
      setShowTimer(false);
      setCurrentGenerationId(null);

      toast({
        title: "Generation Failed",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const startPolling = (generationId: string) => {
    console.log('Starting polling for generation ID:', generationId);
    pollIntervalRef.current = setInterval(async () => {
      try {
        console.log('Polling video status for generation ID:', generationId);
        const { data, error } = await supabase
          .from('video_generations')
          .select('status, video_url')
          .eq('id', generationId)
          .single();

        if (error) {
          console.error('Error polling video status:', error);
          return;
        }

        console.log('Polling result:', data);

        if (data.status === 'completed') {
          console.log('Video generation completed');
          handleVideoComplete();
        } else if (data.status === 'failed') {
          console.log('Video generation failed');
          handleVideoFailed();
        }
      } catch (error) {
        console.error('Polling error:', error);
      }
    }, 3000); // Poll every 3 seconds for faster response
  };

  const handleVideoComplete = () => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
    }
    setShowTimer(false);
    setIsGenerating(false);
    setCurrentGenerationId(null);
    
    // Reset form
    setSelectedImage(null);
    setCaption('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }

    toast({
      title: "Video Generated Successfully!",
      description: "Your video is ready for download. Check your video history.",
      duration: 10000,
    });
  };

  const handleVideoFailed = async () => {
    console.log('Handling video generation failure');
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
    }
    setShowTimer(false);
    setIsGenerating(false);
    setCurrentGenerationId(null);
    
    // Refund credits for failed generation
    if (user) {
      try {
        await supabase.rpc('update_user_credits', {
          p_user_id: user.id,
          p_amount: 10,
          p_type: 'purchase',
          p_description: 'Refund for failed generation'
        });
        setUserCredits(prev => prev + 10);
        console.log('Credits refunded for failed generation');
      } catch (refundError) {
        console.error('Error refunding credits for failed generation:', refundError);
      }
    }
    
    toast({
      title: "Video Generation Failed",
      description: "There was an error generating your video. Your credits have been refunded.",
      variant: "destructive",
    });
  };

  const handleTimeout = async () => {
    console.log('Handling video generation timeout');
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
    }
    setShowTimer(false);
    setIsGenerating(false);
    
    // Update database status to failed on timeout
    if (currentGenerationId && user) {
      try {
        await supabase
          .from('video_generations')
          .update({ status: 'failed' })
          .eq('id', currentGenerationId);
        
        // Refund credits for timeout
        await supabase.rpc('update_user_credits', {
          p_user_id: user.id,
          p_amount: 10,
          p_type: 'purchase',
          p_description: 'Refund for timeout generation'
        });
        setUserCredits(prev => prev + 10);
        console.log('Credits refunded for timeout');
      } catch (error) {
        console.error('Error updating status or refunding credits on timeout:', error);
      }
    }
    
    setCurrentGenerationId(null);
    
    toast({
      title: "Generation Timeout",
      description: "Video generation took longer than expected. Your credits have been refunded.",
      variant: "destructive",
    });
  };


  return (
    <div className="w-full space-y-6">
      {/* Generation Timer */}
      {showTimer && (
        <GenerationTimer
          isActive={showTimer}
          onTimeout={handleTimeout}
          onComplete={handleVideoComplete}
          maxDuration={300}
        />
      )}
      
      <div className="bg-gradient-card rounded-2xl p-6 shadow-xl border border-border/20 backdrop-blur-sm">
        {/* Credits Display */}
        {user && (
          <div className="mb-6 p-4 bg-background/20 rounded-lg border border-border/30">
            <div className="flex items-center justify-center space-x-2">
              <Coins className="h-5 w-5 text-accent" />
              <span className="text-foreground font-medium">Available Credits: {userCredits}</span>
            </div>
          </div>
        )}
        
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
            disabled={isGenerating || showTimer || !selectedImage || !caption.trim() || !user || userCredits < 10}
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
                Generate Video (10 Credits)
              </>
            )}
          </Button>
          <div className="text-center text-sm text-muted-foreground mt-2">
            {!user ? (
              <p>Please login to continue</p>
            ) : userCredits < 10 ? (
              <p className="text-destructive">Insufficient credits. You need 10 credits to generate a video.</p>
            ) : (
              <p>Each video generation costs 10 credits</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};