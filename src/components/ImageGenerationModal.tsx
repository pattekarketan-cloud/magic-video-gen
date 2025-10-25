import React, { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Card } from "@/components/ui/card";
import { Download, Clock, CheckCircle, XCircle, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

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
  
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const isInitializedRef = useRef(false);

  const MAX_DURATION = 180; // 3 minutes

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
        return <Clock className="h-6 w-6 text-primary animate-pulse" />;
      case 'completed':
        return <CheckCircle className="h-6 w-6 text-green-500" />;
      case 'failed':
        return <XCircle className="h-6 w-6 text-red-500" />;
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
      <DialogContent className="sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              {getStatusIcon()}
              Image Generation
            </DialogTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="h-8 w-8 p-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>
        
        <Card className="p-6 space-y-4">
          <div className="text-center">
            <p className="text-lg font-medium">{getStatusText()}</p>
            <p className="text-sm text-muted-foreground mt-1">
              Time elapsed: {formatTime(timeElapsed)}
            </p>
          </div>
          
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Progress</span>
              <span>{Math.round(getProgressPercentage())}%</span>
            </div>
            <Progress value={getProgressPercentage()} className="h-2" />
          </div>
          
          {status === 'processing' && (
            <p className="text-xs text-muted-foreground text-center">
              This may take up to 3 minutes. Please keep this window open.
            </p>
          )}
          
          {status === 'completed' && imageUrl && (
            <div className="space-y-4">
              <p className="text-sm text-green-600 text-center">
                Your image has been generated successfully!
              </p>
              <Button 
                onClick={handleDownload}
                className="w-full"
                size="lg"
              >
                <Download className="h-4 w-4 mr-2" />
                Download Image
              </Button>
            </div>
          )}
          
          {status === 'failed' && (
            <p className="text-sm text-red-600 text-center">
              Something went wrong. Your balance has been refunded.
            </p>
          )}
        </Card>
      </DialogContent>
    </Dialog>
  );
};
