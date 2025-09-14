import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Upload, Image as ImageIcon, Loader2 } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from '@/hooks/useAuth';
import { toast } from "@/hooks/use-toast";
import { VideoGenerationModal } from './VideoGenerationModal';

interface UserProfile {
  credits: number;
}

export const VideoGenerator: React.FC = () => {
  const { user } = useAuth();
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [userCredits, setUserCredits] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [currentGenerationId, setCurrentGenerationId] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch user credits on mount and when user changes
  useEffect(() => {
    if (user) {
      fetchUserCredits();
    }
  }, [user]);

  const fetchUserCredits = async () => {
    if (!user) return;
    
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('credits')
        .eq('user_id', user.id)
        .single();

      if (error) {
        console.error('Error fetching user credits:', error);
        return;
      }

      setUserCredits(data?.credits || 0);
    } catch (error) {
      console.error('Error in fetchUserCredits:', error);
    }
  };

  // Image compression function
  const compressImage = (file: File): Promise<File> => {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d')!;
      const img = new Image();
      
      img.onload = () => {
        // Calculate new dimensions (max 1024px)
        const maxSize = 1024;
        let { width, height } = img;
        
        if (width > height) {
          if (width > maxSize) {
            height = (height * maxSize) / width;
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width = (width * maxSize) / height;
            height = maxSize;
          }
        }
        
        canvas.width = width;
        canvas.height = height;
        
        // Draw and compress
        ctx.drawImage(img, 0, 0, width, height);
        
        canvas.toBlob(
          (blob) => {
            const compressedFile = new File([blob!], file.name, {
              type: 'image/jpeg',
              lastModified: Date.now(),
            });
            resolve(compressedFile);
          },
          'image/jpeg',
          0.8
        );
      };
      
      img.src = URL.createObjectURL(file);
    });
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        toast({
          title: "Invalid File Type",
          description: "Please select an image file (JPG, PNG, etc.)",
          variant: "destructive",
        });
        return;
      }

      // Validate file size (max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        toast({
          title: "File Too Large",
          description: "Please select an image smaller than 10MB",
          variant: "destructive",
        });
        return;
      }

      try {
        const compressedFile = await compressImage(file);
        setSelectedImage(compressedFile);
        console.log('Image compressed and selected:', compressedFile.size, 'bytes');
      } catch (error) {
        console.error('Error compressing image:', error);
        toast({
          title: "Error Processing Image",
          description: "There was an error processing your image. Please try again.",
          variant: "destructive",
        });
      }
    }
  };

  const handleGenerate = async () => {
    console.log('Generate button clicked');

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

    if (userCredits < 10) {
      toast({
        title: "Insufficient Credits",
        description: "You need at least 10 credits to generate a video. Please purchase credits first.",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);

    try {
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
      console.log('Generated video ID:', generationId);
      
      // Set states immediately after getting generation ID
      setCurrentGenerationId(generationId);
      setShowModal(true);
      
      console.log('Modal state set - showModal: true, generationId:', generationId);

      // Create form data for webhook
      const formData = new FormData();
      formData.append('image', selectedImage);
      formData.append('caption', caption);
      formData.append('user_id', user.id);
      formData.append('generation_id', generationId);

      // Send to webhook
      console.log('Sending to webhook...');
      const webhookResponse = await fetch('https://tfotndzuhrdwpgwtspma.supabase.co/functions/v1/video-webhook-proxy', {
        method: 'POST',
        body: formData,
        headers: {
          'Authorization': `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRmb3RuZHp1aHJkd3Bnd3RzcG1hIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTc2OTA1MTIsImV4cCI6MjA3MzI2NjUxMn0.v0ufoWjHzmr6VQCoXxFm_6knzVNQUfb6h1k3HeJ6Evg`,
        },
      });

      const webhookResult = await webhookResponse.json();
      console.log('Webhook response:', webhookResult);

      // Check if server is overloaded
      if (!webhookResponse.ok && webhookResult.error === 'SERVER_OVERLOADED') {
        throw new Error('Server is currently overloaded. Please try again after 5 minutes. All 10 video generation servers are currently processing requests.');
      }

      if (!webhookResponse.ok) {
        throw new Error(`Webhook failed with status: ${webhookResponse.status}`);
      }
      
      toast({
        title: "Video Generation Started",
        description: "Processing your video... Please wait.",
        duration: 3000,
      });

    } catch (error: any) {
      console.error('Video generation error:', error);
      
      const errorMessage = error.message || 'An unexpected error occurred during video generation';
      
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
      setShowModal(false);
      setCurrentGenerationId(null);

      toast({
        title: "Generation Failed",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  // Handle modal completion
  const handleModalComplete = () => {
    setShowModal(false);
    setIsGenerating(false);
    setCurrentGenerationId(null);
    
    // Reset form
    setSelectedImage(null);
    setCaption('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    
    // Refresh credits
    fetchUserCredits();
  };

  // Handle modal failure (only when workflow actually fails)
  const handleModalFailed = async () => {
    setShowModal(false);
    setIsGenerating(false);
    
    // Only refund credits if there's an actual failure from the workflow
    if (user && currentGenerationId) {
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
    
    setCurrentGenerationId(null);
    
    // Refresh credits
    fetchUserCredits();
  };

  return (
    <div className="w-full space-y-6">
      {/* Video Generation Modal */}
      <VideoGenerationModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        generationId={currentGenerationId}
        userId={user?.id || ''}
        onComplete={handleModalComplete}
        onFailed={handleModalFailed}
        maxDuration={600} // 10 minutes to accommodate 100sec wait node + processing
      />
      
      <div className="bg-gradient-card rounded-2xl p-6 shadow-xl border border-border/20 backdrop-blur-sm">
        {/* Credits Display */}
        {user && (
          <div className="mb-6 p-4 bg-primary/10 rounded-lg border border-primary/20">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-primary">Available Credits</span>
              <span className="text-2xl font-bold text-primary">{userCredits}</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Each video generation costs 10 credits
            </p>
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          {/* Image Upload Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-foreground">Upload Image</h3>
            
            <div 
              className="relative border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-primary/50 transition-colors cursor-pointer group"
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
              />
              
              {selectedImage ? (
                <div className="space-y-3">
                  <div className="mx-auto w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center">
                    <ImageIcon className="h-10 w-10 text-green-500" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">Image Selected</p>
                    <p className="text-sm text-muted-foreground truncate">{selectedImage.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {(selectedImage.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedImage(null);
                      if (fileInputRef.current) {
                        fileInputRef.current.value = '';
                      }
                    }}
                  >
                    Remove
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="mx-auto w-20 h-20 bg-primary/20 rounded-full flex items-center justify-center group-hover:bg-primary/30 transition-colors">
                    <Upload className="h-10 w-10 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">Drop your image here</p>
                    <p className="text-sm text-muted-foreground">or click to browse</p>
                    <p className="text-xs text-muted-foreground mt-2">
                      Supports JPG, PNG, GIF (max 10MB)
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Caption Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-foreground">Video Caption</h3>
            
            <div className="space-y-2">
              <Textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Describe what you want to see in your video. Be creative and specific!"
                className="min-h-[120px] resize-none"
                maxLength={500}
              />
              <div className="flex justify-between items-center text-xs text-muted-foreground">
                <span>Tip: Be descriptive for better results</span>
                <span>{caption.length}/500</span>
              </div>
            </div>

            <div className="p-4 bg-muted/50 rounded-lg">
              <h4 className="font-medium text-sm mb-2">💡 Caption Tips:</h4>
              <ul className="text-xs text-muted-foreground space-y-1">
                <li>• Describe actions, movements, and emotions</li>
                <li>• Include setting and atmosphere details</li>
                <li>• Use vivid, specific language</li>
                <li>• Aim for 50-200 characters for best results</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Generate Button */}
        <div className="mt-8 flex justify-center">
          <Button
            onClick={handleGenerate}
            disabled={!user || !selectedImage || !caption.trim() || userCredits < 10 || isGenerating}
            size="lg"
            className="px-12 py-6 text-lg font-semibold"
          >
            {isGenerating ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Generating Video...
              </>
            ) : (
              <>Generate Video (10 Credits)</>
            )}
          </Button>
        </div>

        {!user && (
          <div className="mt-4 text-center">
            <p className="text-sm text-muted-foreground">
              Please sign in to generate videos
            </p>
          </div>
        )}

        {user && userCredits < 10 && (
          <div className="mt-4 text-center">
            <p className="text-sm text-muted-foreground">
              You need at least 10 credits to generate a video
            </p>
          </div>
        )}
      </div>
    </div>
  );
};