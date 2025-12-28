import React, { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Card } from "@/components/ui/card";
import { Download, Clock, CheckCircle, XCircle, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { useNotifications } from "@/hooks/useNotifications";
import { cn } from "@/lib/utils";

interface ImageGenerationModalProps {
  isOpen: boolean;
  onClose: () => void;
  generationId: string | null;
  userId: string;
  onComplete: () => void;
  onFailed: () => void;
}

export const ImageGenerationModal: React.FC<ImageGenerationModalProps> = ({
  isOpen,
  onClose,
  generationId,
  userId,
  onComplete,
  onFailed,
}) => {
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [status, setStatus] = useState<'processing' | 'completed' | 'failed'>('processing');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [showContent, setShowContent] = useState(false);
  
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const isInitializedRef = useRef(false);
  
  const { addNotification } = useNotifications();

  const MAX_DURATION = 180; // 3 minutes
  
  // Trigger animation on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => setShowContent(true), 50);
    } else {
      setShowContent(false);
    }
  }, [isOpen]);

  useEffect(() => {
    console.log('ImageGenerationModal useEffect triggered:', { isOpen, generationId, isInitialized: isInitializedRef.current });
    
    if (isOpen && generationId && !isInitializedRef.current) {
      console.log('Starting image generation tracking for ID:', generationId);
      isInitializedRef.current = true;
      
      setTimeElapsed(0);
      setStatus('processing');
      setImageUrl(null);
      
      // Start timer
      timerRef.current = setInterval(() => {
        setTimeElapsed(prev => {
          const newTime = prev + 1;
          if (newTime >= MAX_DURATION) {
            handleActualTimeout();
          }
          return newTime;
        });
      }, 1000);

      // Start polling for image status
      startPolling();

      // Set up real-time subscription
      const channel = supabase
        .channel(`image-generation-updates-${generationId}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'image_generations',
            filter: `id=eq.${generationId}`
          },
          (payload) => {
            console.log('Real-time update received:', payload);
            if (payload.new.status === 'completed') {
              handleImageCompleted(payload.new.image_url);
            } else if (payload.new.status === 'failed') {
              handleImageFailedInModal();
            }
          }
        )
        .subscribe();

      return () => {
        console.log('Cleaning up ImageGenerationModal for ID:', generationId);
        if (timerRef.current) clearInterval(timerRef.current);
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        supabase.removeChannel(channel);
        isInitializedRef.current = false;
      };
    } else if (!isOpen) {
      isInitializedRef.current = false;
    }
  }, [isOpen, generationId]);

  const startPolling = () => {
    if (!generationId) return;
    
    console.log('🔄 Starting polling for generation ID:', generationId);
    
    pollIntervalRef.current = setInterval(async () => {
      try {
        console.log('🔍 Polling for status of generation:', generationId);
        const { data, error } = await supabase
          .from('image_generations')
          .select('status, image_url')
          .eq('id', generationId)
          .single();

        if (error) {
          console.error('❌ Error polling image status:', error);
          return;
        }

        console.log('📊 Polling result for', generationId, ':', data);

        if (data.status === 'completed') {
          console.log('✅ Image completed detected in polling');
          handleImageCompleted(data.image_url);
        } else if (data.status === 'failed') {
          console.log('❌ Image failed detected in polling');
          handleImageFailedInModal();
        } else {
          console.log('⏳ Image still processing, status:', data.status);
        }
      } catch (error) {
        console.error('❌ Polling error:', error);
      }
    }, 5000); // Poll every 5 seconds
  };

  const handleImageCompleted = async (url: string) => {
    console.log('🎯 Image completed with URL:', url);
    setStatus('completed');
    setImageUrl(url);
    
    if (timerRef.current) clearInterval(timerRef.current);
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    
    // Add to notification center
    addNotification({
      title: "Image Generated Successfully!",
      message: "Your image is ready for download.",
      type: 'success'
    });
    
    toast({
      title: "Image Generated Successfully!",
      description: "Your image is ready for download.",
      duration: 5000,
    });
    
    onComplete();
  };

  const handleImageFailedInModal = async () => {
    console.log('Image generation failed in modal');
    setStatus('failed');
    
    if (timerRef.current) clearInterval(timerRef.current);
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    
    // Add to notification center
    addNotification({
      title: "Image Generation Failed",
      message: "There was an error generating your image. Your balance has been refunded.",
      type: 'error'
    });
    
    toast({
      title: "Image Generation Failed",
      description: "There was an error generating your image. Your balance has been refunded.",
      variant: "destructive",
    });
    
    onFailed();
  };

  const handleActualTimeout = async () => {
    console.log('Image generation timed out after', MAX_DURATION, 'seconds');
    setStatus('failed');
    
    if (timerRef.current) clearInterval(timerRef.current);
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    
    if (generationId) {
      try {
        await supabase
          .from('image_generations')
          .update({ status: 'failed' })
          .eq('id', generationId);
        console.log('Updated generation status to failed due to timeout');
      } catch (error) {
        console.error('Error updating generation status to failed:', error);
      }
    }
    
    toast({
      title: "Image Generation Failed",
      description: "The image generation took too long and has been cancelled. Your balance has been refunded.",
      variant: "destructive",
    });
    
    onFailed();
  };

  const handleDownload = async () => {
    if (!imageUrl) return;
    
    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `image_${generationId}.png`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Download Started",
        description: "Your image download has begun.",
      });
    } catch (error) {
      console.error('Download error:', error);
      toast({
        title: "Download Failed",
        description: "There was an error downloading your image.",
        variant: "destructive",
      });
    }
  };

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getProgressPercentage = (): number => {
    if (status === 'completed') return 100;
    if (status === 'failed') return 0;
    
    // First 60 seconds: 0% to 70%
    const oneMinute = 60;
    if (timeElapsed <= oneMinute) {
      return Math.min((timeElapsed / oneMinute) * 70, 70);
    }
    
    // Remaining time: 70% to 99%
    const remainingTime = timeElapsed - oneMinute;
    const remainingDuration = MAX_DURATION - oneMinute;
    return Math.min(70 + (remainingTime / remainingDuration) * 29, 99);
  };

  const getStatusIcon = () => {
    switch (status) {
      case 'processing':
        return (
          <div className="relative animate-status-pulse">
            <Clock className="h-7 w-7 text-primary" />
            <div className="absolute inset-0 h-7 w-7 rounded-full bg-primary/20 animate-ping" />
          </div>
        );
      case 'completed':
        return (
          <div className="animate-check-appear">
            <CheckCircle className="h-7 w-7 text-green-500" />
          </div>
        );
      case 'failed':
        return (
          <div className="animate-bounce-in">
            <XCircle className="h-7 w-7 text-red-500" />
          </div>
        );
    }
  };

  const getStatusText = () => {
    switch (status) {
      case 'processing':
        return 'Generating your image...';
      case 'completed':
        return 'Image generation completed!';
      case 'failed':
        return 'Image generation failed';
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent 
        className="app-modal p-0 border-0 overflow-hidden" 
        onInteractOutside={(e) => e.preventDefault()}
      >
        {/* Header */}
        <div className={cn(
          "flex items-center justify-between p-4 border-b border-border/30",
          showContent ? "animate-slide-up" : "opacity-0"
        )}>
          <div className="flex items-center gap-3">
            {getStatusIcon()}
            <span className="font-semibold text-foreground">Image Generation</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-8 w-8 rounded-full p-0 bg-secondary/50 hover:bg-secondary"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        
        {/* Content */}
        <div className={cn(
          "p-5 space-y-5",
          showContent ? "animate-pop-in" : "opacity-0"
        )} style={{ animationDelay: '0.1s' }}>
          {/* Status Text */}
          <div className="text-center">
            <p className={cn(
              "text-lg font-semibold transition-all duration-300",
              status === 'completed' && "text-green-500",
              status === 'failed' && "text-red-500"
            )}>
              {getStatusText()}
            </p>
            <p className="text-sm text-primary mt-1">
              Time elapsed: {formatTime(timeElapsed)}
            </p>
          </div>
          
          {/* Progress Section */}
          <div className="space-y-3">
            <div className="flex justify-between text-sm font-medium">
              <span className="text-muted-foreground">Progress</span>
              <span className={cn(
                "transition-all duration-300",
                status === 'completed' && "text-green-500",
                status === 'processing' && "text-foreground"
              )}>
                {Math.round(getProgressPercentage())}%
              </span>
            </div>
            <div className="relative">
              <Progress 
                value={getProgressPercentage()} 
                className={cn(
                  "h-2.5 rounded-full overflow-hidden",
                  status === 'completed' && "[&>div]:bg-green-500",
                  status === 'processing' && "[&>div]:animate-shimmer"
                )}
                animated={status === 'processing'}
              />
            </div>
          </div>
          
          {/* Status Messages */}
          {status === 'processing' && (
            <p className="text-xs text-muted-foreground text-center animate-pulse">
              This may take up to 3 minutes. Please keep this window open.
            </p>
          )}
          
          {status === 'completed' && imageUrl && (
            <div className="space-y-4 animate-slide-up">
              <p className="text-sm text-green-500 text-center font-medium">
                Your image has been generated successfully!
              </p>
              <Button 
                onClick={handleDownload}
                className="w-full h-12 rounded-xl bg-green-500 hover:bg-green-600 text-white font-semibold transition-all active:scale-[0.98]"
              >
                <Download className="h-5 w-5 mr-2" />
                Download Image
              </Button>
            </div>
          )}
          
          {status === 'failed' && (
            <div className="animate-slide-up">
              <p className="text-sm text-red-400 text-center">
                Something went wrong. Your balance has been refunded.
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
