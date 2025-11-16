import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Upload, Image as ImageIcon, Loader2, Clock } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from '@/hooks/useAuth';
import { toast } from "@/hooks/use-toast";
import { VideoGenerationModal } from './VideoGenerationModal';
import { SocialPostingOptions } from './SocialPostingOptions';
import { useWebhookLoadBalancer } from "@/hooks/useWebhookLoadBalancer";
import { use8secWebhookLoadBalancer } from "@/hooks/use8secWebhookLoadBalancer";
import { use10secWebhookLoadBalancer } from "@/hooks/use10secWebhookLoadBalancer";


interface UserProfile {
  credits: number;
}

type VideoDuration = '8sec' | '10sec' | '15sec' | '25sec' | '1min' | null;

export const VideoGenerator: React.FC = () => {
  const { user } = useAuth();
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [captions, setCaptions] = useState<string[]>(['', '', '', '', '']); // For 25sec storyboard
  const [detailedDescription, setDetailedDescription] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [userCredits, setUserCredits] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [currentGenerationId, setCurrentGenerationId] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<VideoDuration>(null);
  const [mode, setMode] = useState<'text' | 'image' | 'cgi-ads'>('text');
  const [selectedCgiTemplate, setSelectedCgiTemplate] = useState<'template1' | 'template2'>('template1');
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '16:9'>('9:16');
  const [socialPostingOption, setSocialPostingOption] = useState<'immediate' | 'dashboard' | 'none'>('none');
  const [hasConnectedAccounts, setHasConnectedAccounts] = useState(false);
  const { getAvailableWebhook: get30secAvailableWebhook, markWebhookActive: mark30secWebhookActive, markWebhookInactive: mark30secWebhookInactive, isServerOverloaded: is30secServerOverloaded } = useWebhookLoadBalancer();
  const { getAvailableWebhook: get8secAvailableWebhook, markWebhookActive: mark8secWebhookActive, releaseWebhook: release8secWebhook, getWebhookStats: get8secWebhookStats } = use8secWebhookLoadBalancer();
  const { getAvailableWebhook: get10secAvailableWebhook, markWebhookActive: mark10secWebhookActive, releaseWebhook: release10secWebhook, getWebhookStats: get10secWebhookStats } = use10secWebhookLoadBalancer();
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const requestInProgressRef = useRef<boolean>(false);
  const lastRequestTimeRef = useRef<number>(0);
  

  // Check 30sec server status only when needed
  const check30secServerAvailability = async () => {
    try {
      // Check specifically for 30sec generations that are pending
      const { data: activeGenerations, error } = await supabase
        .from('video_generations')
        .select('id, created_at, image_url')
        .eq('status', 'pending')
        .like('image_url', '30sec%') // Only check 30sec generations
        .gte('created_at', new Date(Date.now() - 15 * 60 * 1000).toISOString()) // Last 15 minutes
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error checking 30sec server status:', error);
        return true; // Allow generation if we can't check
      }

      // Check if there are any 30sec pending generations in last 15 minutes
      const has30secPending = activeGenerations && activeGenerations.length > 0;
      
      console.log('30sec server check:', {
        pending30secCount: activeGenerations?.length || 0,
        isAvailable: !has30secPending
      });

      return !has30secPending;
    } catch (error) {
      console.error('Error checking 30sec server availability:', error);
      return true; // Allow generation if we can't check
    }
  };

  // Fetch user credits and social connections on mount and when user changes
  useEffect(() => {
    if (user) {
      fetchUserCredits();
      checkSocialConnections();
    }
  }, [user]);

  const checkSocialConnections = async () => {
    if (!user) return;
    
    try {
      const { data, error } = await supabase
        .from('social_media_connections')
        .select('id')
        .eq('user_id', user.id)
        .limit(1);

      if (error) {
        console.error('Error checking social connections:', error);
        return;
      }

      setHasConnectedAccounts(data && data.length > 0);
    } catch (error) {
      console.error('Error checking social connections:', error);
    }
  };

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

    // For CGI Ads, auto-set video duration to 10sec
    const effectiveDuration = mode === 'cgi-ads' ? '10sec' : videoDuration;

    if (!effectiveDuration) {
      toast({
        title: "Duration Required",
        description: "Please select video duration first",
        variant: "destructive",
      });
      return;
    }

    // Validate inputs based on mode
    if (mode === 'image' || mode === 'cgi-ads') {
      if (!selectedImage) {
        toast({
          title: "Missing Information",
          description: "Please upload an image",
          variant: "destructive",
        });
        return;
      }
      // For CGI ads, caption is auto-generated, so skip validation
      if (mode !== 'cgi-ads') {
        // For 25sec image-to-video, check captions array; otherwise check caption
        if (videoDuration === '25sec') {
          if (!captions.every(c => c.trim())) {
            toast({
              title: "All Captions Required",
              description: "Please fill in all 5 caption fields for the 25-second storyboard video.",
              variant: "destructive",
            });
            return;
          }
        } else {
          if (!caption.trim()) {
            toast({
              title: "Missing Information",
              description: "Please enter a caption",
              variant: "destructive",
            });
            return;
          }
        }
      }
    } else {
      // For text-to-video mode
      if (videoDuration === '25sec') {
        if (!captions.every(c => c.trim())) {
          toast({
            title: "All Captions Required",
            description: "Please fill in all 5 caption fields for the 25-second storyboard video.",
            variant: "destructive",
          });
          return;
        }
      } else {
        if (!caption.trim()) {
          toast({
            title: "Missing Information",
            description: "Please enter a caption",
            variant: "destructive",
          });
          return;
        }
      }
    }

    const requiredRupees = effectiveDuration === '1min' ? 150 : 
                           effectiveDuration === '25sec' ? 150 : 
                           effectiveDuration === '15sec' ? 50 :
                           effectiveDuration === '10sec' ? 30 : 100;
    
    if (userCredits < requiredRupees) {
      toast({
        title: "Insufficient Balance",
        description: `You need at least ₹${requiredRupees} to generate a ${effectiveDuration} video. Please recharge your wallet.`,
        variant: "destructive",
      });
      return;
    }

    // Check server availability if needed
    if (effectiveDuration === '1min') {
      const isServerAvailable = await check30secServerAvailability();
      if (!isServerAvailable) {
        toast({
          title: "Server Busy",
          description: "Server full with other your request please try again after 10 min",
          variant: "destructive",
        });
        return;
      }
    } else if (effectiveDuration === '8sec') {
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
    } else if (effectiveDuration === '10sec' || effectiveDuration === '15sec' || effectiveDuration === '25sec') {
      // For 10sec, 15sec and 25sec, use kie.ai - no server capacity check needed
      await handleKieAiGeneration(requiredRupees, effectiveDuration);
      return;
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
      // Deduct rupees first
      const { error: deductError } = await supabase.rpc('update_user_credits', {
        p_user_id: user.id,
        p_amount: requiredRupees,
        p_type: 'deduction',
        p_description: `Video generation (${videoDuration})`
      });

      if (deductError) {
        console.error('Balance deduction error:', deductError);
        throw deductError;
      }

      // Update local balance
      setUserCredits(prev => prev - requiredRupees);

      // Record video generation in database first to get ID
      const { data: videoData, error: videoError } = await supabase
        .from('video_generations')
        .insert({
          user_id: user.id,
          caption: caption,
          image_url: `${videoDuration}-${selectedImage.name}`, // Store duration info in image_url
          status: 'pending',
          post_to_social: socialPostingOption !== 'none',
          post_immediately: socialPostingOption === 'immediate'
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
        webhookUrl = 'https://ai.kpstructures.com/webhook/2695086f-f30a-4bd5-92cb-155600f4e170';
      } else {
        // 8sec webhooks only
        const availableWebhook = get8secAvailableWebhook();
        if (!availableWebhook) {
          throw new Error('No available webhook for 8sec generation');
        }
        webhookUrl = availableWebhook;
      }

      // Mark webhook as active for load balancing (8sec only)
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
      
      // Refund rupees on error
      try {
        await supabase.rpc('update_user_credits', {
          p_user_id: user.id,
          p_amount: requiredRupees,
          p_type: 'purchase',
          p_description: 'Refund for failed generation'
        });
        setUserCredits(prev => prev + requiredRupees);
      } catch (refundError) {
        console.error('Error refunding balance:', refundError);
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
  }, [user, videoDuration, selectedImage, caption, detailedDescription, userCredits, get8secAvailableWebhook, mark8secWebhookActive, get8secWebhookStats, get10secAvailableWebhook, mark10secWebhookActive, get10secWebhookStats]);

  // Handle modal completion
  const handleModalComplete = () => {
    requestInProgressRef.current = false;
    setShowModal(false);
    setIsGenerating(false);
    setCurrentGenerationId(null);
    
    // Reset form
    setSelectedImage(null);
    setCaption('');
    setCaptions(['', '', '', '', '']);
    setDetailedDescription('');
    setVideoDuration(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    
    // Refresh credits
    fetchUserCredits();
  };

  // Handle kie.ai video generation (10sec and 25sec)
  const handleKieAiGeneration = async (requiredRupees: number, effectiveDuration?: string) => {
    const duration = effectiveDuration || videoDuration;
    requestInProgressRef.current = true;
    setIsGenerating(true);

    try {
      // Validate 25sec captions
      if (duration === '25sec') {
        const allCaptionsFilled = captions.every(c => c.trim().length > 0);
        if (!allCaptionsFilled) {
          toast({
            title: "All Captions Required",
            description: "Please fill in all 5 caption fields for the 25-second storyboard video.",
            variant: "destructive",
          });
          requestInProgressRef.current = false;
          setIsGenerating(false);
          return;
        }
      }

      let imageUrl = '';
      
      // Upload image if in image-to-video mode or cgi-ads mode
      if (mode === 'image' || mode === 'cgi-ads') {
        if (!selectedImage) {
          toast({
            title: "Image Required",
            description: "Please upload an image for image-to-video generation.",
            variant: "destructive",
          });
          requestInProgressRef.current = false;
          setIsGenerating(false);
          return;
        }

        // Upload image to storage
        const fileExt = selectedImage.name.split('.').pop();
        const fileName = `${user!.id}/${Date.now()}.${fileExt}`;
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('ugc-video-inputs')
          .upload(fileName, selectedImage);

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('ugc-video-inputs')
          .getPublicUrl(fileName);
        
        imageUrl = publicUrl;
      }

      // Deduct rupees
      const modeDescription = mode === 'text' ? 'text-to-video' : mode === 'cgi-ads' ? 'cgi-ads' : 'image-to-video';
      const { error: updateError } = await supabase.rpc('update_user_credits', {
        p_user_id: user!.id,
        p_amount: requiredRupees,
        p_type: 'deduction',
        p_description: `Video generation (${duration} - ${modeDescription})`
      });

      if (updateError) throw updateError;

      // Update local balance
      setUserCredits(prev => prev - requiredRupees);

      // Create video generation record
      const captionToStore = videoDuration === '25sec' ? captions.join(' | ') : caption;
      const { data: generationData, error: generationError } = await supabase
        .from('video_generations')
        .insert({
          user_id: user!.id,
          caption: captionToStore,
          image_url: imageUrl || `${videoDuration}-text-to-video`,
          status: 'pending',
          post_to_social: socialPostingOption !== 'none',
          post_immediately: socialPostingOption === 'immediate'
        })
        .select()
        .single();

      if (generationError) throw generationError;

      // Process referral commission
      try {
        await supabase.functions.invoke('process-referral-commission', {
          body: {
            userId: user!.id,
            generationId: generationData.id,
            amount: requiredRupees,
            generationType: 'video'
          }
        });
      } catch (commissionError) {
        console.error('Error processing commission:', commissionError);
        // Don't fail the generation if commission processing fails
      }

      setCurrentGenerationId(generationData.id);
      setShowModal(true);

      // Call kie.ai edge function
      const requestBody: any = {
        generationId: generationData.id,
        mode: mode === 'text' ? 'text-to-video' : 'image-to-video',
        imageUrl: imageUrl || undefined,
        userId: user!.id,
        duration: duration
      };

      // For CGI Ads, use predefined caption based on selected template
      if (mode === 'cgi-ads') {
        if (selectedCgiTemplate === 'template1') {
          requestBody.prompt = "Generate a cinematic CGI commercial video featuring the uploaded product image as the hero object. The product should float gently in mid-air inside a dark luxury studio environment with premium golden lighting and reflective floor surface. Start with a slow close-up reveal — camera smoothly dollying toward the product while soft light streaks move across the frame. Around 3 seconds, introduce a burst of elegant motion — shimmering liquid splash or mist particles swirling dynamically around the product in slow motion, reacting to light. Maintain realistic physics and glossy reflections. Continue with macro close-ups showing highlights and surface details, enhanced by cinematic depth of field and subtle lens flares. End with a hero reveal shot — camera orbiting 360° around the product, light sweeping dramatically before fading out to black. Background: deep black-to-charcoal gradient with soft volumetric glow and gold specular accents. Lighting: three-point setup — key light warm golden hue, rim light cool white, subtle bounce for contour. Visual tone: hyper-realistic CGI, ultra-smooth motion, premium commercial aesthetic. No text, no watermark, no human models — only the product showcased in 3D animated CGI environment. Style: modern luxury brand (similar to Dior, Chanel, or Gucci fragrance commercials).";
        } else {
          requestBody.prompt = "Create a 17-second cinematic CGI commercial video featuring the uploaded product image as the hero object. The product should float gracefully in mid-air inside a dark luxury studio environment with a reflective glossy floor and volumetric golden-blue lighting. Phase 1 (0–4 s): Begin with a slow dolly-in camera movement revealing the product emerging from shadows. Add soft moving light streaks across its surface. Phase 2 (4–10 s): Introduce dynamic liquid splash and particle mist swirling elegantly around the product in slow motion. Maintain realistic reflections and refracted lighting. Camera begins a smooth orbit movement. Phase 3 (10–17 s): Transition to macro close-ups of the product's texture and surface. Add cinematic lens flares, glowing edges, and golden highlight passes. End with a centered hero shot as the light fades out to black. Environment: Dark luxury studio with black and gold reflections, subtle haze, and depth of field. Lighting: Key golden light, cool blue rim, soft volumetric glow behind product. Tone: Premium, realistic CGI, suitable for perfume or skincare brands. Camera style: cinematic slow dolly → orbit → macro → fade. No text, no watermark, no people. Consistent motion and lighting — only replace the product image each time.";
        }
        requestBody.aspectRatio = aspectRatio;
      }
      // For 25sec, send all 5 prompts (works for both text-to-video and image-to-video)
      else if (duration === '25sec') {
        requestBody.prompts = captions;
        requestBody.aspectRatio = aspectRatio; // Send aspect ratio for 25sec as well
      } else {
        requestBody.prompt = caption;
        requestBody.aspectRatio = aspectRatio;
      }

      console.log('Calling kie-ai-video-generation with body:', requestBody);
      const { data: kieData, error: kieError } = await supabase.functions.invoke('kie-ai-video-generation', {
        body: requestBody
      });

      console.log('Kie AI response:', { data: kieData, error: kieError });

      if (kieError) {
        console.error('Kie AI edge function error:', kieError);
        throw kieError;
      }

      toast({
        title: "Video Generation Started",
        description: "Your video is being generated. This may take a few minutes.",
      });

      // Reset form
      setSelectedImage(null);
      setCaption('');
      setCaptions(['', '', '', '', '']);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

    } catch (error: any) {
      console.error('Error starting kie.ai generation:', error);
      toast({
        title: "Generation Failed",
        description: error.message || "Failed to start video generation.",
        variant: "destructive",
      });
      requestInProgressRef.current = false;
      setIsGenerating(false);
    }
  };

  // Handle modal failure (only when workflow actually fails)
  const handleModalFailed = async () => {
    const requiredRupees = videoDuration === '1min' ? 150 : 
                          videoDuration === '25sec' ? 150 : 
                          videoDuration === '15sec' ? 50 :
                          videoDuration === '10sec' ? 30 : 100;
    
    requestInProgressRef.current = false;
    setShowModal(false);
    setIsGenerating(false);
    
    // Only refund rupees if there's an actual failure from the workflow
    if (user && currentGenerationId) {
      try {
        await supabase.rpc('update_user_credits', {
          p_user_id: user.id,
          p_amount: requiredRupees,
          p_type: 'purchase',
          p_description: 'Refund for failed generation'
        });
        setUserCredits(prev => prev + requiredRupees);
        console.log('Balance refunded for failed generation');
      } catch (refundError) {
        console.error('Error refunding balance for failed generation:', refundError);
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
        maxDuration={videoDuration === '1min' ? 1500 : videoDuration === '25sec' ? 900 : videoDuration === '15sec' ? 720 : 600} // 25 minutes for 1min, 15 minutes for 25sec, 12 minutes for 15sec, 10 minutes for 8sec/10sec
        videoDuration={videoDuration}
      />
      
      <div className="bg-gradient-card rounded-2xl p-6 shadow-xl border border-border/20 backdrop-blur-sm">
        {/* Credits Display */}
        {user && (
          <div className="mb-6 p-4 bg-primary/10 rounded-lg border border-primary/20">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-primary">Available Balance</span>
              <span className="text-2xl font-bold text-primary">₹{userCredits}</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {!videoDuration ? 'Select a duration to see cost' :
               videoDuration === '8sec' ? 'Each 8-second video costs ₹100' :
               videoDuration === '10sec' ? 'Each 10-second video costs ₹30' : 
               videoDuration === '15sec' ? 'Each 15-second video costs ₹50' :
               videoDuration === '25sec' ? 'Each 25-second storyboard video costs ₹150' :
               'Each 1-minute video costs ₹150'}
            </p>
          </div>
        )}

        {/* Video Duration Selection - Moved to top */}
        <div className="mb-6">
          <div className="mb-4">
            <h3 className="text-lg font-semibold text-foreground mb-4">Video Duration</h3>
            <div className="flex flex-col md:flex-row gap-3">
              <Button
                type="button"
                variant={mode === 'text' ? 'default' : 'outline'}
                size="sm"
                className="w-full md:w-auto"
                onClick={() => {
                  setMode('text');
                  setVideoDuration('10sec');
                  setSelectedImage(null);
                }}
              >
                Text to Video
              </Button>
              <Button
                type="button"
                variant={mode === 'image' ? 'default' : 'outline'}
                size="sm"
                className="w-full md:w-auto"
                onClick={() => {
                  setMode('image');
                  if (videoDuration === '10sec') {
                    setVideoDuration('8sec');
                  }
                }}
              >
                Image to Video
              </Button>
              <Button
                type="button"
                variant={mode === 'cgi-ads' ? 'default' : 'outline'}
                size="sm"
                className="w-full md:w-auto"
                onClick={() => {
                  setMode('cgi-ads');
                  setVideoDuration('10sec');
                  setSelectedImage(null);
                }}
              >
                CGI Ads
              </Button>
            </div>
          </div>
          <div className={`${mode === 'text' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 max-w-2xl mx-auto' : mode === 'cgi-ads' ? 'hidden' : 'grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4'}`}>
            {mode === 'image' && (
              <>
                <button
                  type="button"
                  onClick={() => setVideoDuration('8sec')}
                  className={`p-4 rounded-xl border-2 transition-all ${
                    videoDuration === '8sec'
                      ? 'border-primary bg-primary/10 ring-2 ring-primary/20'
                      : 'border-border hover:border-primary/50 bg-card'
                  }`}
                >
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <Clock className="h-5 w-5 text-primary" />
                      <span className="font-semibold">8 Seconds</span>
                    </div>
                    <p className="text-sm text-muted-foreground">₹100</p>
                    <p className="text-sm text-muted-foreground mt-1">Quick & Fast</p>
                  </div>
                </button>
                
                <button
                  type="button"
                  onClick={() => setVideoDuration('10sec')}
                  className={`relative p-4 rounded-xl border-2 transition-all ${
                    videoDuration === '10sec'
                      ? 'border-primary bg-primary/10 ring-2 ring-primary/20'
                      : 'border-border hover:border-primary/50 bg-card'
                  }`}
                >
                  <div className="absolute top-2 right-2 text-lg">
                    ⚡
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <Clock className="h-5 w-5 text-primary" />
                      <span className="font-semibold">10 Seconds</span>
                    </div>
                    <p className="text-sm text-muted-foreground">₹30</p>
                    <p className="text-sm text-muted-foreground mt-1">Balanced</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setVideoDuration('25sec')}
                  className={`relative p-4 rounded-xl border-2 transition-all ${
                    videoDuration === '25sec'
                      ? 'border-primary bg-primary/10 ring-2 ring-primary/20'
                      : 'border-border hover:border-primary/50 bg-card'
                  }`}
                >
                  <div className="absolute top-2 right-2 text-lg">
                    🎬
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <Clock className="h-5 w-5 text-primary" />
                      <span className="font-semibold">25 Seconds</span>
                    </div>
                    <p className="text-sm text-muted-foreground">₹150</p>
                    <p className="text-sm text-muted-foreground mt-1">Storyboard</p>
                  </div>
                </button>
              </>
            )}
            
            {mode === 'text' && (
              <>
                <button
                  type="button"
                  onClick={() => setVideoDuration('10sec')}
                  className={`relative p-4 rounded-xl border-2 transition-all ${
                    videoDuration === '10sec'
                      ? 'border-primary bg-primary/10 ring-2 ring-primary/20'
                      : 'border-border hover:border-primary/50 bg-card'
                  }`}
                >
                  <div className="absolute top-2 right-2 text-lg">
                    ⚡
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <Clock className="h-5 w-5 text-primary" />
                      <span className="font-semibold">10 Seconds</span>
                    </div>
                    <p className="text-sm text-muted-foreground">₹30</p>
                    <p className="text-sm text-muted-foreground mt-1">Balanced</p>
                    <p className="text-sm text-muted-foreground font-medium">(recommended)</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setVideoDuration('15sec')}
                  className={`relative p-4 rounded-xl border-2 transition-all ${
                    videoDuration === '15sec'
                      ? 'border-primary bg-primary/10 ring-2 ring-primary/20'
                      : 'border-border hover:border-primary/50 bg-card'
                  }`}
                >
                  <div className="absolute top-2 right-2 text-lg">
                    🎥
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <Clock className="h-5 w-5 text-primary" />
                      <span className="font-semibold">15 Seconds</span>
                    </div>
                    <p className="text-sm text-muted-foreground">₹50</p>
                    <p className="text-sm text-muted-foreground mt-1">Extended</p>
                  </div>
                </button>
              </>
            )}
          </div>

          {/* Aspect Ratio Selection for 10sec, 15sec, and 25sec videos */}
          {(videoDuration === '10sec' || videoDuration === '15sec' || videoDuration === '25sec') && (
            <div className="mt-4 flex items-center justify-center gap-2">
              <span className="text-sm font-medium">Aspect Ratio:</span>
              <Button
                type="button"
                variant={aspectRatio === '9:16' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setAspectRatio('9:16')}
              >
                9:16 (Portrait)
              </Button>
              <Button
                type="button"
                variant={aspectRatio === '16:9' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setAspectRatio('16:9')}
              >
                16:9 (Landscape)
              </Button>
            </div>
          )}
        </div>

        {/* CGI Ads Mode - Showcase and Upload */}
        {mode === 'cgi-ads' && (
          <div className="space-y-6">
            {/* Template Selection */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-foreground">Select CGI Template</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Template 1 */}
                <div 
                  className={`relative rounded-xl overflow-hidden border-2 cursor-pointer transition-all ${
                    selectedCgiTemplate === 'template1' 
                      ? 'border-primary ring-2 ring-primary/50' 
                      : 'border-border hover:border-primary/50'
                  }`}
                  onClick={() => setSelectedCgiTemplate('template1')}
                >
                  <video 
                    src="/videos/cgi-ads-showcase.mp4" 
                    controls 
                    className="w-full h-auto"
                    poster="/videos/cgi-ads-showcase.mp4"
                  >
                    Your browser does not support the video tag.
                  </video>
                  <div className="absolute top-2 right-2 bg-background/80 backdrop-blur-sm px-3 py-1 rounded-full">
                    <span className="text-xs font-medium">Template 1</span>
                  </div>
                </div>

                {/* Template 2 */}
                <div 
                  className={`relative rounded-xl overflow-hidden border-2 cursor-pointer transition-all ${
                    selectedCgiTemplate === 'template2' 
                      ? 'border-primary ring-2 ring-primary/50' 
                      : 'border-border hover:border-primary/50'
                  }`}
                  onClick={() => setSelectedCgiTemplate('template2')}
                >
                  <video 
                    src="/videos/cgi-ads-showcase-2.mp4" 
                    controls 
                    className="w-full h-auto"
                    poster="/videos/cgi-ads-showcase-2.mp4"
                  >
                    Your browser does not support the video tag.
                  </video>
                  <div className="absolute top-2 right-2 bg-background/80 backdrop-blur-sm px-3 py-1 rounded-full">
                    <span className="text-xs font-medium">Template 2</span>
                  </div>
                </div>
              </div>
              <p className="text-sm text-muted-foreground text-center">
                Select a template style for your CGI commercial video
              </p>
            </div>

            {/* Image Upload for CGI Ads */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-foreground">Upload Product Image</h3>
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
                      <p className="font-medium text-foreground">Drop your product image here</p>
                      <p className="text-sm text-muted-foreground">or click to browse</p>
                      <p className="text-xs text-muted-foreground mt-2">
                        Supports JPG, PNG (max 10MB)
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Aspect Ratio Selection */}
            <div className="flex items-center justify-center gap-2">
              <span className="text-sm font-medium">Aspect Ratio:</span>
              <Button
                type="button"
                variant={aspectRatio === '9:16' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setAspectRatio('9:16')}
              >
                9:16 (Portrait)
              </Button>
              <Button
                type="button"
                variant={aspectRatio === '16:9' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setAspectRatio('16:9')}
              >
                16:9 (Landscape)
              </Button>
            </div>

            {/* Generate Button */}
            <Button
              onClick={handleGenerate}
              disabled={isGenerating || !selectedImage}
              className="w-full"
              size="lg"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Generating CGI Ad...
                </>
              ) : (
                <>Generate CGI Commercial (₹30)</>
              )}
            </Button>

            <div className="p-4 bg-muted/50 rounded-lg">
              <h4 className="font-medium text-sm mb-2">ℹ️ About CGI Ads:</h4>
              <ul className="text-xs text-muted-foreground space-y-1">
                <li>• Creates cinematic commercial-style videos</li>
                <li>• Features your product in a luxury studio environment</li>
                <li>• Includes dynamic lighting, reflections, and motion effects</li>
                <li>• 10-second duration with premium CGI aesthetics</li>
                <li>• Perfect for product launches and social media ads</li>
              </ul>
            </div>
          </div>
        )}

        <div className={`grid gap-6 ${mode === 'text' ? 'md:grid-cols-1' : mode === 'cgi-ads' ? 'hidden' : 'md:grid-cols-2'}`}>
          {/* Image Upload Section - Only for Image to Video mode */}
          {mode === 'image' && (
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
          )}

          {/* Caption and Detailed Description Section */}
          <div className="space-y-4">
            {videoDuration === '25sec' ? (
              <div>
                <h3 className="text-lg font-semibold text-foreground mb-4">Story Prompts (5 Required)</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  The 25-second storyboard requires 5 prompts that will guide different segments of your video.
                </p>
                <div className="space-y-3">
                  {captions.map((cap, index) => (
                    <div key={index} className="space-y-2">
                      <label className="text-sm font-medium">Prompt {index + 1}</label>
                      <Textarea
                        value={cap}
                        onChange={(e) => {
                          const newCaptions = [...captions];
                          newCaptions[index] = e.target.value;
                          setCaptions(newCaptions);
                        }}
                        placeholder={`Describe segment ${index + 1} of your video...`}
                        className="min-h-[80px] resize-none"
                        maxLength={500}
                      />
                      <div className="text-xs text-muted-foreground text-right">
                        {cap.length}/500
                      </div>
                    </div>
                  ))}
                </div>
                <div className="p-4 bg-muted/50 rounded-lg mt-4">
                  <h4 className="font-medium text-sm mb-2">💡 Storyboard Tips:</h4>
                  <ul className="text-xs text-muted-foreground space-y-1">
                    <li>• Each prompt describes a different part of the story</li>
                    <li>• Make prompts flow naturally from one to the next</li>
                    <li>• Be specific about actions, scenes, and transitions</li>
                    <li>• Use vivid, descriptive language for best results</li>
                  </ul>
                </div>
              </div>
            ) : videoDuration === '1min' ? (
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
                    maxLength={2000}
                  />
                  <div className="flex justify-between items-center text-xs text-muted-foreground">
                    <span>Tip: Be descriptive for better results</span>
                    <span>{caption.length}/2000</span>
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
                    maxLength={2000}
                  />
                  <div className="flex justify-between items-center text-xs text-muted-foreground">
                    <span>Tip: Be descriptive for better results</span>
                    <span>{caption.length}/2000</span>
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

        {/* Social Posting Options */}
        <div className="mt-6">
          <SocialPostingOptions
            value={socialPostingOption}
            onChange={setSocialPostingOption}
            hasConnectedAccounts={hasConnectedAccounts}
          />
        </div>

        {/* Generate Button - Hidden for CGI Ads mode (has its own button) */}
        {mode !== 'cgi-ads' && (
          <div className="mt-8 flex justify-center">
            <Button
              onClick={handleGenerate}
              disabled={!user || (mode === 'image' && !selectedImage) || 
                (videoDuration === '25sec' ? !captions.every(c => c.trim()) : !caption.trim()) || 
                !videoDuration ||
                userCredits < (videoDuration === '1min' ? 150 : videoDuration === '25sec' ? 150 : videoDuration === '15sec' ? 50 : videoDuration === '10sec' ? 30 : 100) || 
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
                <>Generate Video {videoDuration ? `(₹${videoDuration === '1min' ? '150' : videoDuration === '25sec' ? '150' : videoDuration === '15sec' ? '50' : videoDuration === '10sec' ? '30' : '100'})` : ''}</>
              )}
            </Button>
          </div>
        )}

        {!user && (
          <div className="mt-4 text-center">
            <p className="text-sm text-muted-foreground">
              Please sign in to generate videos
            </p>
          </div>
        )}

        {user && videoDuration && userCredits < (videoDuration === '1min' ? 150 : videoDuration === '25sec' ? 150 : videoDuration === '10sec' ? 30 : 100) && (
          <div className="mt-4 text-center">
            <p className="text-sm text-muted-foreground">
              You need at least ₹{videoDuration === '1min' ? 150 : videoDuration === '25sec' ? 150 : videoDuration === '10sec' ? 30 : 100} to generate a {videoDuration} video
            </p>
          </div>
        )}
      </div>
    </div>
  );
};