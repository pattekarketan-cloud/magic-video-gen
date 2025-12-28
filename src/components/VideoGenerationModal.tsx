import React, { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Download, Clock, CheckCircle, XCircle, Image, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { useNotifications } from "@/hooks/useNotifications";
import { cn } from "@/lib/utils";

interface VideoGenerationModalProps {
  isOpen: boolean;
  onClose: () => void;
  generationId: string | null;
  userId: string;
  onComplete: () => void;
  onFailed: () => void;
  maxDuration: number; // in seconds
  videoDuration?: '8sec' | '10sec' | '15sec' | '25sec' | '1min'; // Add video duration prop
}

export const VideoGenerationModal: React.FC<VideoGenerationModalProps> = ({
  isOpen,
  onClose,
  generationId,
  userId,
  onComplete,
  onFailed,
  maxDuration = 300, // 5 minutes default for 8sec
  videoDuration = '8sec' // default to 8sec
}) => {
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [status, setStatus] = useState<'processing' | 'completed' | 'failed'>('processing');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState<string>('');
  const [showContent, setShowContent] = useState(false);
  
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const isInitializedRef = useRef(false);
  
  const { addNotification } = useNotifications();
  
  // Trigger animation on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => setShowContent(true), 50);
    } else {
      setShowContent(false);
    }
  }, [isOpen]);

  useEffect(() => {
    console.log('VideoGenerationModal useEffect triggered:', { isOpen, generationId, isInitialized: isInitializedRef.current });
    
    if (isOpen && generationId && !isInitializedRef.current) {
      console.log('Starting video generation tracking for ID:', generationId);
      isInitializedRef.current = true;
      
      setTimeElapsed(0);
      setStatus('processing');
      setVideoUrl(null);
      setImageUrl(null);
      setCaption('');
      
      // Start timer
      timerRef.current = setInterval(() => {
        setTimeElapsed(prev => {
          const newTime = prev + 1;
          // Timeout after maxDuration
          if (newTime >= maxDuration) {
            handleActualTimeout();
          }
          return newTime;
        });
      }, 1000);

      // Start polling for video status
      startPolling();

      // Set up real-time subscription
      const channel = supabase
        .channel(`video-generation-updates-${generationId}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'video_generations',
            filter: `id=eq.${generationId}`
          },
          (payload) => {
            console.log('Real-time update received:', payload);
            if (payload.new.status === 'completed') {
              handleVideoCompleted(payload.new.video_url, payload.new.caption, payload.new.generated_image_url);
            } else if (payload.new.status === 'failed') {
              handleVideoFailedInModal();
            }
          }
        )
        .subscribe();

      return () => {
        console.log('Cleaning up VideoGenerationModal for ID:', generationId);
        if (timerRef.current) clearInterval(timerRef.current);
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        supabase.removeChannel(channel);
        isInitializedRef.current = false;
      };
    } else if (!isOpen) {
      // Reset initialization flag when modal closes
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
          .from('video_generations')
          .select('status, video_url, caption, generated_image_url')
          .eq('id', generationId)
          .single();

        if (error) {
          console.error('❌ Error polling video status:', error);
          return;
        }

        console.log('📊 Polling result for', generationId, ':', data);

        if (data.status === 'completed') {
          console.log('✅ Video completed detected in polling, calling handleVideoCompleted');
          handleVideoCompleted(data.video_url, data.caption, data.generated_image_url);
        } else if (data.status === 'failed') {
          console.log('❌ Video failed detected in polling');
          handleVideoFailedInModal();
        } else {
          console.log('⏳ Video still processing, status:', data.status);
        }
      } catch (error) {
        console.error('❌ Polling error:', error);
      }
    }, 5000); // Poll every 5 seconds
  };

  const handleVideoCompleted = async (url: string, videoCaption: string, generatedImageUrl?: string) => {
    console.log('🎯 Video completed with URL:', url, 'Image URL:', generatedImageUrl);
    console.log('🎯 Setting imageUrl state to:', generatedImageUrl || null);
    setStatus('completed');
    setVideoUrl(url);
    setImageUrl(generatedImageUrl || null);
    setCaption(videoCaption || '');
    
    if (timerRef.current) clearInterval(timerRef.current);
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    
    // Notify webhook cleanup
    if (generationId) {
      try {
        await fetch(`https://tfotndzuhrdwpgwtspma.supabase.co/functions/v1/video-webhook-cleanup`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRmb3RuZHp1aHJkd3Bnd3RzcG1hIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTc2OTA1MTIsImV4cCI6MjA3MzI2NjUxMn0.v0ufoWjHzmr6VQCoXxFm_6knzVNQUfb6h1k3HeJ6Evg`
          },
          body: JSON.stringify({ generation_id: generationId })
        });
      } catch (error) {
        console.error('Error cleaning up webhook:', error);
      }
    }
    
    // Add to notification center
    addNotification({
      title: "Video Generated Successfully!",
      message: "Your video is ready for download.",
      type: 'success'
    });
    
    toast({
      title: "Video Generated Successfully!",
      description: "Your video is ready for download.",
      duration: 5000,
    });
    
    // Don't auto-close modal - let user close manually
    // onComplete();
  };

  const handleVideoFailedInModal = async () => {
    console.log('Video generation failed in modal');
    setStatus('failed');
    
    if (timerRef.current) clearInterval(timerRef.current);
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    
    // Notify webhook cleanup
    if (generationId) {
      try {
        await fetch(`https://tfotndzuhrdwpgwtspma.supabase.co/functions/v1/video-webhook-cleanup`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRmb3RuZHp1aHJkd3Bnd3RzcG1hIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTc2OTA1MTIsImV4cCI6MjA3MzI2NjUxMn0.v0ufoWjHzmr6VQCoXxFm_6knzVNQUfb6h1k3HeJ6Evg`
          },
          body: JSON.stringify({ generation_id: generationId })
        });
      } catch (error) {
        console.error('Error cleaning up webhook:', error);
      }
    }
    
    toast({
      title: "Video Generation Failed",
      description: "There was an error generating your video. Your credits have been refunded.",
      variant: "destructive",
    });
    
    onFailed();
  };

  const handleActualTimeout = async () => {
    console.log('Video generation timed out after', maxDuration, 'seconds');
    setStatus('failed');
    
    if (timerRef.current) clearInterval(timerRef.current);
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    
    // Update database status to failed for timeout
    if (generationId) {
      try {
        await supabase
          .from('video_generations')
          .update({ status: 'failed' })
          .eq('id', generationId);
        console.log('Updated generation status to failed due to timeout');
      } catch (error) {
        console.error('Error updating generation status to failed:', error);
      }
    }
    
    // Call onFailed to trigger credit refund for timeout
    toast({
      title: "Video Generation Failed",
      description: "The video generation took too long and has been cancelled. Your credits have been refunded.",
      variant: "destructive",
    });
    
    onFailed();
  };

  const handleDownload = async () => {
    if (!videoUrl) return;
    
    try {
      // First try fetch approach for same-origin or CORS-enabled URLs
      const response = await fetch(videoUrl, { mode: 'cors' });
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = `video_${generationId}.mp4`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        
        toast({
          title: "Download Started",
          description: "Your video download has begun.",
        });
        return;
      }
      throw new Error('Fetch failed');
    } catch (error) {
      console.log('Fetch download failed, opening in new tab:', error);
      // Fallback: open in new tab for CORS-restricted URLs
      window.open(videoUrl, '_blank');
      toast({
        title: "Video Opened",
        description: "Video opened in new tab. Right-click and 'Save video as' to download.",
      });
    }
  };

  const handleImageDownload = () => {
    if (!imageUrl) return;
    
    // Open image URL in new tab for download
    window.open(imageUrl, '_blank');
    
    toast({
      title: "Image Opened",
      description: "The image has been opened in a new tab.",
    });
  };

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getProgressPercentage = (): number => {
    if (status === 'completed') return 100;
    if (status === 'failed') return 0;
    
    if (videoDuration === '1min') {
      // 1min video: 25 minutes total (1500 seconds)
      // First 10 minutes (600 seconds) = 60% progress
      // Remaining 15 minutes (900 seconds) = 40% progress
      const tenMinutes = 600; // 10 minutes in seconds
      
      if (timeElapsed <= tenMinutes) {
        // First 10 minutes: 0% to 60%
        return Math.min((timeElapsed / tenMinutes) * 60, 60);
      } else {
        // Remaining 15 minutes: 60% to 100%
        const remainingTime = timeElapsed - tenMinutes;
        const remainingDuration = maxDuration - tenMinutes;
        return Math.min(60 + (remainingTime / remainingDuration) * 40, 99); // Cap at 99% until completion
      }
    } else if (videoDuration === '25sec') {
      // 25sec video: 15 minutes total (900 seconds)
      // First 7 minutes (420 seconds) = 60% progress
      // Remaining 8 minutes (480 seconds) = 40% progress
      const sevenMinutes = 420; // 7 minutes in seconds
      
      if (timeElapsed <= sevenMinutes) {
        // First 7 minutes: 0% to 60%
        return Math.min((timeElapsed / sevenMinutes) * 60, 60);
      } else {
        // Remaining 8 minutes: 60% to 100%
        const remainingTime = timeElapsed - sevenMinutes;
        const remainingDuration = maxDuration - sevenMinutes;
        return Math.min(60 + (remainingTime / remainingDuration) * 40, 99); // Cap at 99% until completion
      }
    } else if (videoDuration === '15sec') {
      // 15sec video: 12 minutes total (720 seconds)
      // First 5 minutes (300 seconds) = 60% progress
      // Remaining 7 minutes (420 seconds) = 40% progress
      const fiveMinutes = 300; // 5 minutes in seconds
      
      if (timeElapsed <= fiveMinutes) {
        // First 5 minutes: 0% to 60%
        return Math.min((timeElapsed / fiveMinutes) * 60, 60);
      } else {
        // Remaining 7 minutes: 60% to 100%
        const remainingTime = timeElapsed - fiveMinutes;
        const remainingDuration = maxDuration - fiveMinutes;
        return Math.min(60 + (remainingTime / remainingDuration) * 40, 99); // Cap at 99% until completion
      }
    } else {
      // 8sec and 10sec videos: original timing (10 minutes total)
      const twoMinutes = 120; // 2 minutes in seconds
      
      if (timeElapsed <= twoMinutes) {
        // First 2 minutes: 0% to 70%
        return Math.min((timeElapsed / twoMinutes) * 70, 70);
      } else {
        // Remaining time: 70% to 100%
        const remainingTime = timeElapsed - twoMinutes;
        const remainingDuration = maxDuration - twoMinutes;
        return Math.min(70 + (remainingTime / remainingDuration) * 30, 99); // Cap at 99% until completion
      }
    }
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
        return 'Generating your video...';
      case 'completed':
        return 'Video generation completed!';
      case 'failed':
        return 'Video generation failed';
    }
  };

  console.log('Rendering VideoGenerationModal with:', { isOpen, generationId, status });

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-sm" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3 text-center justify-center">
            <div className={cn(
              "h-12 w-12 rounded-2xl flex items-center justify-center",
              status === 'processing' && "bg-primary/10",
              status === 'completed' && "bg-green-500/10",
              status === 'failed' && "bg-destructive/10"
            )}>
              {getStatusIcon()}
            </div>
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 text-center">
          <div>
            <h3 className="text-lg font-semibold text-foreground">{getStatusText()}</h3>
            <p className="text-sm text-muted-foreground mt-1">
              {formatTime(timeElapsed)} elapsed
            </p>
          </div>
          
          <div className="space-y-2">
            <Progress value={getProgressPercentage()} className="h-2 rounded-full" />
            <p className="text-xs text-muted-foreground">
              {Math.round(getProgressPercentage())}% complete
            </p>
          </div>
          
          {status === 'processing' && (
            <p className="text-xs text-muted-foreground bg-secondary/50 rounded-xl p-3">
              This may take up to {videoDuration === '1min' ? '25' : videoDuration === '25sec' ? '15' : videoDuration === '15sec' ? '12' : '10'} minutes. Keep this window open.
            </p>
          )}
          
          {status === 'completed' && videoUrl && (
            <div className="space-y-3 pt-2">
              <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-3">
                <p className="text-sm text-green-400 font-medium">
                  Your video is ready!
                </p>
              </div>
              <Button 
                onClick={handleDownload}
                className="w-full h-12 rounded-xl font-semibold"
                size="lg"
              >
                <Download className="h-5 w-5 mr-2" />
                Download Video
              </Button>
              {imageUrl && (
                <Button 
                  onClick={handleImageDownload}
                  className="w-full h-12 rounded-xl"
                  size="lg"
                  variant="outline"
                >
                  <Image className="h-5 w-5 mr-2" />
                  Download Image
                </Button>
              )}
            </div>
          )}
          
          {status === 'failed' && (
            <div className="bg-destructive/10 border border-destructive/20 rounded-xl p-3">
              <p className="text-sm text-destructive">
                Something went wrong. Your credits have been refunded.
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};