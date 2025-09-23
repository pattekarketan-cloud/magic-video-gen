import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Upload, Image as ImageIcon, Loader2, Clock, Users, MessageCircle } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from '@/hooks/useAuth';
import { toast } from "@/hooks/use-toast";
import { VideoGenerationModal } from './VideoGenerationModal';
import { useWebhookLoadBalancer } from "@/hooks/useWebhookLoadBalancer";
import { use12secWebhookLoadBalancer } from "@/hooks/use12secWebhookLoadBalancer";
import { use8secWebhookLoadBalancer } from "@/hooks/use8secWebhookLoadBalancer";


interface UserProfile {
  credits: number;
}

type VideoDuration = '8sec' | '12sec' | '32sec' | '1min' | null;

export const VideoGenerator: React.FC = () => {
  const { user } = useAuth();
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [detailedDescription, setDetailedDescription] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [userCredits, setUserCredits] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [currentGenerationId, setCurrentGenerationId] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<VideoDuration>(null);
  const [hasBetaAccess, setHasBetaAccess] = useState<boolean>(false);
  const [has1minBetaAccess, setHas1minBetaAccess] = useState<boolean>(false);
  const [showBetaDialog, setShowBetaDialog] = useState(false);
  const { getAvailableWebhook: get32secAvailableWebhook, markWebhookActive: mark32secWebhookActive, markWebhookInactive: mark32secWebhookInactive, isServerOverloaded: is32secServerOverloaded } = useWebhookLoadBalancer();
  const { getAvailableWebhook: get12secAvailableWebhook, releaseWebhook: release12secWebhook, getWebhookStats: get12secWebhookStats } = use12secWebhookLoadBalancer();
  const { getAvailableWebhook: get8secAvailableWebhook, markWebhookActive: mark8secWebhookActive, releaseWebhook: release8secWebhook, getWebhookStats: get8secWebhookStats } = use8secWebhookLoadBalancer();
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const requestInProgressRef = useRef<boolean>(false);
  const lastRequestTimeRef = useRef<number>(0);
  

  // Check 32sec server status only when needed
  const check32secServerAvailability = async () => {
    try {
      // Check specifically for 32sec generations that are pending
      const { data: activeGenerations, error } = await supabase
        .from('video_generations')
        .select('id, created_at, image_url')
        .eq('status', 'pending')
        .like('image_url', '32sec%') // Only check 32sec generations
        .gte('created_at', new Date(Date.now() - 15 * 60 * 1000).toISOString()) // Last 15 minutes
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error checking 32sec server status:', error);
        return true; // Allow generation if we can't check
      }

      // Check if there are any 32sec pending generations in last 15 minutes
      const has32secPending = activeGenerations && activeGenerations.length > 0;
      
      console.log('32sec server check:', {
        pending32secCount: activeGenerations?.length || 0,
        isAvailable: !has32secPending
      });

      return !has32secPending;
    } catch (error) {
      console.error('Error checking 32sec server availability:', error);
      return true; // Allow generation if we can't check
    }
  };

  // Check if user has beta access for 32sec videos
  const checkBetaAccess = async () => {
    if (!user?.email) {
      setHasBetaAccess(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('beta_users_32sec')
        .select('id')
        .eq('email', user.email)
        .single();

      if (error && error.code !== 'PGRST116') { // PGRST116 is "not found" error
        console.error('Error checking beta access:', error);
        setHasBetaAccess(false);
        return;
      }

      setHasBetaAccess(!!data);
      console.log('Beta access check:', { email: user.email, hasBetaAccess: !!data });
    } catch (error) {
      console.error('Error in checkBetaAccess:', error);
      setHasBetaAccess(false);
    }
  };

  // Check if user has beta access for 1min videos
  const check1minBetaAccess = async () => {
    if (!user?.email) {
      setHas1minBetaAccess(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('beta_users_1min')
        .select('id')
        .eq('email', user.email)
        .single();

      if (error && error.code !== 'PGRST116') { // PGRST116 is "not found" error
        console.error('Error checking 1min beta access:', error);
        setHas1minBetaAccess(false);
        return;
      }

      setHas1minBetaAccess(!!data);
      console.log('1min Beta access check:', { email: user.email, has1minBetaAccess: !!data });
    } catch (error) {
      console.error('Error in check1minBetaAccess:', error);
      setHas1minBetaAccess(false);
    }
  };

  // Fetch user credits and check beta access on mount and when user changes
  useEffect(() => {
    if (user) {
      fetchUserCredits();
      checkBetaAccess();
      check1minBetaAccess();
    } else {
      setHasBetaAccess(false);
      setHas1minBetaAccess(false);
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
      // Check if video duration is selected first
      if (!videoDuration) {
        toast({
          title: "Duration Required",
          description: "Please select video duration first",
          variant: "destructive",
        });
        return;
      }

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

  // Handle 32sec button click with beta access check
  const handle32secClick = () => {
    if (!user) {
      toast({
        title: "Authentication Required",
        description: "Please sign in to generate videos",
        variant: "destructive",
      });
      return;
    }

    if (hasBetaAccess) {
      setVideoDuration('32sec');
    } else {
      setShowBetaDialog(true);
    }
  };

  // Handle 1min button click with beta access check
  const handle1minClick = () => {
    if (!user) {
      toast({
        title: "Authentication Required",
        description: "Please sign in to generate videos",
        variant: "destructive",
      });
      return;
    }

    if (has1minBetaAccess) {
      setVideoDuration('1min');
    } else {
      setShowBetaDialog(true);
    }
  };

  const handleGenerate = useCallback(async () => {
    console.log('Generate button clicked');

    // Prevent duplicate requests with debouncing (minimum 2 seconds between clicks)
    const now = Date.now();
    if (now - lastRequestTimeRef.current < 2000) {
      console.log('Request blocked due to debouncing (too fast)');
      return;
    }
    lastRequestTimeRef.current = now;

    // Double-check if request is already in progress
    if (requestInProgressRef.current || isGenerating) {
      console.log('Generation already in progress, blocking duplicate request');
      toast({
        title: "Generation In Progress",
        description: "Please wait for the current generation to complete.",
        variant: "destructive",
      });
      return;
    }

    if (!user) {
      toast({
        title: "Authentication Required",
        description: "Please sign in to generate videos",
        variant: "destructive",
      });
      return;
    }

    if (!videoDuration) {
      toast({
        title: "Duration Required",
        description: "Please select video duration first",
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

    const requiredCredits = videoDuration === '1min' ? 50 : (videoDuration === '32sec' ? 30 : (videoDuration === '12sec' ? 15 : 10));
    
    if (userCredits < requiredCredits) {
      toast({
        title: "Insufficient Credits",
        description: `You need at least ${requiredCredits} credits to generate a ${videoDuration} video. Please purchase credits first.`,
        variant: "destructive",
      });
      return;
    }

    // Check server availability if needed
    if (videoDuration === '32sec') {
      const isServerAvailable = await check32secServerAvailability();
      if (!isServerAvailable) {
        toast({
          title: "Server Busy",
          description: "Server full with other your request please try again after 10 min",
          variant: "destructive",
        });
        return;
      }
    } else if (videoDuration === '1min') {
      // For 1min videos, we use a dedicated webhook so no server overload check needed
      // but you could add specific checks here if needed in the future
    } else if (videoDuration === '12sec') {
      // Check server capacity and get webhook for 12sec
      const stats = get12secWebhookStats();
      
      if (stats.isServerOverloaded) {
        toast({
          title: "Server Overloaded",
          description: "All video generation slots are currently busy. Please try again in 5 minutes.",
          variant: "destructive",
        });
        return;
      }
    } else if (videoDuration === '8sec') {
      // Check server capacity for 8sec
      const stats = get8secWebhookStats();
      
      if (stats.isServerOverloaded) {
        toast({
          title: "Server Overloaded",
          description: "All video generation slots are currently busy. Please try again in 5 minutes.",
          variant: "destructive",
        });
        return;
      }
    }

    // Mark request as in progress immediately
    requestInProgressRef.current = true;
    setIsGenerating(true);

    // Check if there's already a pending generation for this user
    try {
      const { data: existingGeneration, error: checkError } = await supabase
        .from('video_generations')
        .select('id, status')
        .eq('user_id', user.id)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (checkError) {
        console.error('Error checking existing generations:', checkError);
      }

      if (existingGeneration) {
        requestInProgressRef.current = false;
        setIsGenerating(false);
        toast({
          title: "Generation In Progress",
          description: "You already have a video generation in progress. Please wait for it to complete.",
          variant: "destructive",
        });
        return;
      }
    } catch (error) {
      console.error('Error checking for existing generation:', error);
      requestInProgressRef.current = false;
      setIsGenerating(false);
      return;
    }

    try {
      // Deduct credits first
      const { error: creditError } = await supabase.rpc('update_user_credits', {
        p_user_id: user.id,
        p_amount: requiredCredits,
        p_type: 'deduction',
        p_description: `Video generation (${videoDuration})`
      });

      if (creditError) {
        console.error('Credit deduction error:', creditError);
        throw creditError;
      }

      // Update local credits
      setUserCredits(prev => prev - requiredCredits);

      // Record video generation in database first to get ID
      const { data: videoData, error: videoError } = await supabase
        .from('video_generations')
        .insert({
          user_id: user.id,
          caption: caption,
          image_url: `${videoDuration}-${selectedImage.name}`, // Store duration info in image_url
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
      if (detailedDescription.trim()) {
        formData.append('detailed_description', detailedDescription);
      }
      formData.append('user_id', user.id);
      formData.append('generation_id', generationId);

      // Choose webhook based on duration
      let webhookUrl: string;
      if (videoDuration === '1min') {
        webhookUrl = 'https://ai.kpstructures.com/webhook/53a55200-fb2d-4dec-88e3-58611d7ee1ed';
      } else if (videoDuration === '32sec') {
        webhookUrl = 'https://ai.kpstructures.com/webhook/2695086f-f30a-4bd5-92cb-155600f4e170';
      } else if (videoDuration === '12sec') {
        const availableWebhook = get12secAvailableWebhook();
        if (!availableWebhook) {
          throw new Error('No available webhook for 12sec generation');
        }
        webhookUrl = availableWebhook;
      } else {
        const availableWebhook = get8secAvailableWebhook();
        if (!availableWebhook) {
          throw new Error('No available webhook for 8sec generation');
        }
        webhookUrl = availableWebhook;
      }

      // Mark webhook as active for load balancing
      if (videoDuration === '8sec' && generationId) {
        mark8secWebhookActive(webhookUrl, generationId);
      }

      // Send to webhook
      console.log('Sending to webhook:', webhookUrl);
      const webhookResponse = await fetch(webhookUrl, {
        method: 'POST',
        body: formData,
        headers: videoDuration === '8sec' ? {
          'Authorization': `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRmb3RuZHp1aHJkd3Bnd3RzcG1hIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTc2OTA1MTIsImV4cCI6MjA3MzI2NjUxMn0.v0ufoWjHzmr6VQCoXxFm_6knzVNQUfb6h1k3HeJ6Evg`,
        } : undefined,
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
        description: `Processing your ${videoDuration} video... Please wait.`,
        duration: 3000,
      });

    } catch (error: any) {
      console.error('Video generation error:', error);
      
      const errorMessage = error.message || 'An unexpected error occurred during video generation';
      
      // Refund credits on error
      try {
        await supabase.rpc('update_user_credits', {
          p_user_id: user.id,
          p_amount: requiredCredits,
          p_type: 'purchase',
          p_description: 'Refund for failed generation'
        });
        setUserCredits(prev => prev + requiredCredits);
      } catch (refundError) {
        console.error('Error refunding credits:', refundError);
      }


      // Clean up on error
      requestInProgressRef.current = false;
      setIsGenerating(false);
      setShowModal(false);
      setCurrentGenerationId(null);

      toast({
        title: "Generation Failed",
        description: errorMessage,
        variant: "destructive",
      });
    }
  }, [user, videoDuration, selectedImage, caption, detailedDescription, userCredits, get8secAvailableWebhook, get12secAvailableWebhook, mark8secWebhookActive, get8secWebhookStats]);

  // Handle modal completion
  const handleModalComplete = () => {
    requestInProgressRef.current = false;
    setShowModal(false);
    setIsGenerating(false);
    setCurrentGenerationId(null);
    
    // Reset form
    setSelectedImage(null);
    setCaption('');
    setDetailedDescription('');
    setVideoDuration(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    
    // Refresh credits
    fetchUserCredits();
  };

  // Handle modal failure (only when workflow actually fails)
  const handleModalFailed = async () => {
    const requiredCredits = videoDuration === '1min' ? 50 : (videoDuration === '32sec' ? 30 : (videoDuration === '12sec' ? 15 : 10));
    
    requestInProgressRef.current = false;
    setShowModal(false);
    setIsGenerating(false);
    
    // Only refund credits if there's an actual failure from the workflow
    if (user && currentGenerationId) {
      try {
        await supabase.rpc('update_user_credits', {
          p_user_id: user.id,
          p_amount: requiredCredits,
          p_type: 'purchase',
          p_description: 'Refund for failed generation'
        });
        setUserCredits(prev => prev + requiredCredits);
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
      {/* Beta Access Dialog */}
      <Dialog open={showBetaDialog} onOpenChange={setShowBetaDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              Beta Feature Access
            </DialogTitle>
            <DialogDescription className="space-y-3 pt-2">
              <p className="text-base">
                This model is currently available for beta users only.
              </p>
              <p className="text-sm">
                Get beta user access from admin by contacting on WhatsApp support:
              </p>
              <div className="flex items-center gap-2 p-3 bg-primary/10 rounded-lg">
                <MessageCircle className="h-4 w-4 text-primary" />
                <span className="font-semibold text-primary">9561620042</span>
              </div>
              <p className="text-xs text-muted-foreground italic">
                Access for all users will be enabled in few days.
              </p>
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setShowBetaDialog(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Video Generation Modal */}
      <VideoGenerationModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        generationId={currentGenerationId}
        userId={user?.id || ''}
        onComplete={handleModalComplete}
        onFailed={handleModalFailed}
        maxDuration={videoDuration === '1min' ? 1200 : (videoDuration === '32sec' ? 900 : 600)} // 20 minutes for 1min, 15 minutes for 32sec, 10 minutes for 8sec
        videoDuration={videoDuration}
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
              {!videoDuration ? 'Select a duration to see cost' :
               videoDuration === '8sec' ? 'Each 8-second video costs 10 credits' : 
               videoDuration === '12sec' ? 'Each 12-second video costs 15 credits' :
               videoDuration === '32sec' ? 'Each 32-second video costs 30 credits' :
               'Each 1-minute video costs 50 credits'}
            </p>
          </div>
        )}

        {/* Video Duration Selection - Moved to top */}
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-foreground mb-4">Video Duration</h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => setVideoDuration('8sec')}
              className={`relative p-3 rounded-xl border-2 transition-all ${
                videoDuration === '8sec'
                  ? 'border-primary bg-primary/10 ring-2 ring-primary/20'
                  : 'border-border hover:border-primary/50 bg-card'
              }`}
            >
              <div className="absolute top-1 right-1 text-sm">
                ⚡
              </div>
              <div className="text-center">
                <div className="flex items-center justify-center gap-1 mb-1">
                  <Clock className="h-4 w-4 text-primary" />
                  <span className="font-semibold text-sm">8 Seconds</span>
                </div>
                <p className="text-xs text-muted-foreground">10 Credits</p>
                <p className="text-xs text-muted-foreground mt-0.5">Quick & Fast</p>
                <p className="text-xs text-muted-foreground">(recommended)</p>
              </div>
            </button>
            
            <button
              type="button"
              onClick={() => setVideoDuration('12sec')}
              className={`p-3 rounded-xl border-2 transition-all ${
                videoDuration === '12sec'
                  ? 'border-primary bg-primary/10 ring-2 ring-primary/20'
                  : 'border-border hover:border-primary/50 bg-card'
              }`}
            >
              <div className="text-center">
                <div className="flex items-center justify-center gap-1 mb-1">
                  <Clock className="h-4 w-4 text-primary" />
                  <span className="font-semibold text-sm">12 Seconds</span>
                </div>
                <p className="text-xs text-muted-foreground">15 Credits</p>
                <p className="text-xs text-muted-foreground mt-0.5">Medium Length</p>
                <p className="text-xs text-muted-foreground">(no audio, only visuals)</p>
              </div>
            </button>
            
            <button
              type="button"
              onClick={handle32secClick}
              className={`p-3 rounded-xl border-2 transition-all ${
                videoDuration === '32sec'
                  ? 'border-primary bg-primary/10 ring-2 ring-primary/20'
                  : 'border-border hover:border-primary/50 bg-card'
              }`}
            >
              <div className="text-center">
                <div className="flex items-center justify-center gap-1 mb-1">
                  <Clock className="h-4 w-4 text-primary" />
                  <span className="font-semibold text-sm">32 Seconds</span>
                </div>
                <p className="text-xs text-muted-foreground">30 Credits</p>
                <p className="text-xs text-muted-foreground mt-0.5">Detailed & Long</p>
              </div>
            </button>
            
            <div className="relative">
              <button
                type="button"
                disabled
                className="p-3 rounded-xl border-2 border-border/50 bg-muted/30 text-muted-foreground cursor-not-allowed transition-all w-full opacity-60"
              >
                <div className="text-center">
                  <div className="flex items-center justify-center gap-1 mb-1">
                    <Clock className="h-4 w-4" />
                    <span className="font-semibold text-sm">1 Minute</span>
                  </div>
                  <p className="text-xs opacity-80">50 Credits</p>
                  <p className="text-xs opacity-80 mt-0.5">Premium & Extended</p>
                </div>
              </button>
              <div className="absolute inset-0 flex items-center justify-center rounded-xl">
                <span className="text-xs font-semibold text-primary px-3 py-1 bg-primary/20 rounded-lg border border-primary/30 shadow-sm backdrop-blur-sm">
                  Coming Soon
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Image Upload Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-foreground">Upload Image</h3>
            
            <div 
              className="relative border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-primary/50 transition-colors cursor-pointer group"
              onClick={() => {
                if (!videoDuration) {
                  toast({
                    title: "Duration Required",
                    description: "Please select video duration first",
                    variant: "destructive",
                  });
                  return;
                }
                fileInputRef.current?.click();
              }}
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
                    {!videoDuration && (
                      <p className="text-xs text-red-500 mt-2 font-medium">
                        Please select video duration
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Caption and Detailed Description Section */}
          <div className="space-y-4">
            {videoDuration === '32sec' || videoDuration === '1min' ? (
              <Tabs defaultValue="caption" className="space-y-4">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="caption">Video Caption</TabsTrigger>
                  <TabsTrigger value="description">Detailed Description</TabsTrigger>
                </TabsList>
                
                <TabsContent value="caption" className="space-y-4">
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
                </TabsContent>
                
                <TabsContent value="description" className="space-y-4">
                  <div className="space-y-2">
                    <Textarea
                      value={detailedDescription}
                      onChange={(e) => setDetailedDescription(e.target.value)}
                      placeholder="Provide detailed product description, features, benefits, or any additional information about your video content..."
                      className="min-h-[120px] resize-none"
                      maxLength={1000}
                    />
                    <div className="flex justify-between items-center text-xs text-muted-foreground">
                      <span>Optional: Add detailed information</span>
                      <span>{detailedDescription.length}/1000</span>
                    </div>
                  </div>

                  <div className="p-4 bg-muted/50 rounded-lg">
                    <h4 className="font-medium text-sm mb-2">💡 Description Tips:</h4>
                    <ul className="text-xs text-muted-foreground space-y-1">
                      <li>• Include product features and benefits</li>
                      <li>• Mention target audience or use cases</li>
                      <li>• Add technical specifications if relevant</li>
                      <li>• Describe the desired style or mood</li>
                    </ul>
                  </div>
                </TabsContent>
              </Tabs>
            ) : (
              <div>
                <h3 className="text-lg font-semibold text-foreground mb-4">Video Caption</h3>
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

                <div className="p-4 bg-muted/50 rounded-lg mt-4">
                  <h4 className="font-medium text-sm mb-2">💡 Caption Tips:</h4>
                  <ul className="text-xs text-muted-foreground space-y-1">
                    <li>• Describe actions, movements, and emotions</li>
                    <li>• Include setting and atmosphere details</li>
                    <li>• Use vivid, specific language</li>
                    <li>• Aim for 50-200 characters for best results</li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>


        {/* Generate Button */}
        <div className="mt-8 flex justify-center">
          <Button
            onClick={handleGenerate}
            disabled={!user || !selectedImage || !caption.trim() || !videoDuration ||
              userCredits < (videoDuration === '1min' ? 50 : (videoDuration === '32sec' ? 30 : (videoDuration === '12sec' ? 15 : 10))) || 
              isGenerating}
            size="lg"
            className="px-12 py-6 text-lg font-semibold"
          >
            {isGenerating ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Generating Video...
              </>
            ) : (
              <>Generate Video {videoDuration ? `(${videoDuration === '1min' ? '50' : (videoDuration === '32sec' ? '30' : (videoDuration === '12sec' ? '15' : '10'))} Credits)` : ''}</>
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

        {user && videoDuration && userCredits < (videoDuration === '1min' ? 50 : (videoDuration === '32sec' ? 30 : (videoDuration === '12sec' ? 15 : 10))) && (
          <div className="mt-4 text-center">
            <p className="text-sm text-muted-foreground">
              You need at least {videoDuration === '1min' ? 50 : (videoDuration === '32sec' ? 30 : (videoDuration === '12sec' ? 15 : 10))} credits to generate a {videoDuration} video
            </p>
          </div>
        )}
      </div>
    </div>
  );
};