import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ArrowLeft, Link, Loader2 } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import ProgressModal from "@/components/ProgressModal";
import { Header } from "@/components/Header";

const LinkToVideo = () => {
  const navigate = useNavigate();
  const [userId, setUserId] = useState<string | null>(null);
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [linkUrl, setLinkUrl] = useState("");
  const [orientation, setOrientation] = useState<"landscape" | "portrait">("landscape");
  const [duration, setDuration] = useState<"15sec" | "30sec">("15sec");
  const [audioLanguage, setAudioLanguage] = useState("Indian Male Hindi");
  const [generating, setGenerating] = useState(false);
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [progressValue, setProgressValue] = useState(0);
  const [generatedVideo, setGeneratedVideo] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const COST_15SEC = 50;
  const COST_30SEC = 100;
  const MAX_TIME = 600; // 10 minutes for 30-sec videos

  const currentCost = duration === "30sec" ? COST_30SEC : COST_15SEC;

  const audioLanguages = [
    { value: "Indian Male Hindi", label: "Indian Male Hindi" },
    { value: "Indian Male English", label: "Indian Male English" },
    { value: "Indian Female Hindi", label: "Indian Female Hindi" },
    { value: "Indian Female English", label: "Indian Female English" },
  ];

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        toast.error("Please login to access this page");
        navigate('/');
        return;
      }

      setUserId(session.user.id);
      await fetchBalance(session.user.id);
      setLoading(false);
    };

    checkAuth();
  }, [navigate]);

  const fetchBalance = async (uid: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('credits')
        .eq('user_id', uid)
        .single();

      if (error) throw error;
      setBalance(data?.credits || 0);
    } catch (error) {
      console.error('Error fetching balance:', error);
    }
  };

  const cleanText = (input: string) => {
    return (input || "")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/`{1,3}[\s\S]*?`{1,3}/g, "")
      .replace(/#+\s?/g, "")
      .replace(/\s+/g, " ")
      .trim();
  };

  const clamp = (text: string, max: number) => {
    if (text.length <= max) return text;
    return text.slice(0, max - 1).trimEnd() + "…";
  };

  // AI-powered prompt generation that analyzes website type
  const generateAIPrompt = async (
    scrapedContent: { title: string; description: string; markdown: string; sourceURL: string },
    language: string,
    videoDuration: '15sec' | '30sec',
    videoAspectRatio: string
  ): Promise<{ prompt?: string; prompt1?: string; prompt2?: string; websiteType?: string }> => {
    try {
      toast.info("Analyzing website to create perfect video prompt...");
      
      const { data, error } = await supabase.functions.invoke("generate-video-prompt", {
        body: {
          scrapedContent,
          language,
          duration: videoDuration,
          aspectRatio: videoAspectRatio
        },
      });

      if (error || !data?.success) {
        console.error("AI prompt generation failed:", error || data?.error);
        // Fallback to basic prompt
        return getFallbackPrompt(scrapedContent, language, videoDuration);
      }

      if (videoDuration === '15sec') {
        return { prompt: data.prompt };
      } else {
        toast.info(`Detected website type: ${data.websiteType || 'General'}`);
        return { 
          prompt1: data.prompt1, 
          prompt2: data.prompt2,
          websiteType: data.websiteType
        };
      }
    } catch (err) {
      console.error("Error in AI prompt generation:", err);
      return getFallbackPrompt(scrapedContent, language, videoDuration);
    }
  };

  // Fallback prompt if AI generation fails
  const getFallbackPrompt = (
    scrapedContent: { title: string; description: string; markdown: string; sourceURL: string },
    language: string,
    videoDuration: '15sec' | '30sec'
  ): { prompt?: string; prompt1?: string; prompt2?: string } => {
    const { title, description, markdown, sourceURL } = scrapedContent;
    const excerpt = clamp(cleanText(markdown || ""), 800);
    const businessName = title || "this business";

    if (videoDuration === '15sec') {
      const prompt = `Create a professional promotional video for: ${businessName}
Website: ${sourceURL}
About: ${description || excerpt}

IMPORTANT: Analyze the content to determine if this is a SERVICE (agency, consulting, SaaS) or PRODUCT (physical item).
- For SERVICES: Show abstract concepts, professional environments, happy customers, workflows
- For PRODUCTS: Show the actual product, packaging, usage

Structure:
0-3s: Engaging hook with main value proposition
3-10s: Showcase 2-3 key benefits/features mentioned in the content
10-15s: Strong call-to-action

Voiceover: ${language}, professional and confident tone
DO NOT invent features not mentioned in the content.`;

      return { prompt: clamp(prompt, 1900) };
    } else {
      const sharedStyle = `
VISUAL STYLE:
- Clean, professional background matching the business type
- Consistent lighting and color grading across both clips
- Smooth camera movements
- No abrupt scene changes at clip boundaries`;

      const prompt1 = `Create Part 1 of a 2-part promotional video for: ${businessName}
Website: ${sourceURL}
About: ${description || excerpt}

This is a ${excerpt.toLowerCase().includes('service') || excerpt.toLowerCase().includes('agency') || excerpt.toLowerCase().includes('consult') ? 'SERVICE-BASED' : 'BUSINESS'} website.

Structure (0-15s):
0-4s: Professional opening with business name/logo
4-12s: Introduce the main offering and 2 key benefits
12-15s: Transition scene - camera slowly pulls back, scene fades slightly

Voiceover (${language}): Introduce the business warmly, end with "and that's just the beginning..." or similar transition phrase.

${sharedStyle}
CRITICAL: End with a stable, neutral scene for seamless transition to Part 2.`;

      const prompt2 = `Create Part 2 of a 2-part promotional video for: ${businessName}
Website: ${sourceURL}
About: ${description || excerpt}

This is a ${excerpt.toLowerCase().includes('service') || excerpt.toLowerCase().includes('agency') || excerpt.toLowerCase().includes('consult') ? 'SERVICE-BASED' : 'BUSINESS'} website.

Structure (0-15s):
0-3s: Continue from Part 1's ending - same visual style, camera slowly zooms in
3-10s: Show 2-3 additional benefits or customer success indicators
10-15s: Strong closing with clear call-to-action

Voiceover (${language}): Start with "What's more..." or "Plus...", end with compelling CTA.

${sharedStyle}
CRITICAL: Match Part 1's visual style exactly. Start where Part 1 ended.`;

      return { prompt1: clamp(prompt1, 1900), prompt2: clamp(prompt2, 1900) };
    }
  };

  const handleGenerate = async () => {
    if (!userId) {
      toast.error("Please login to generate videos");
      return;
    }

    if (!linkUrl.trim()) {
      toast.error("Please enter a link URL");
      return;
    }

    try {
      new URL(linkUrl);
    } catch {
      toast.error("Please enter a valid URL");
      return;
    }

    if (balance < currentCost) {
      toast.error("Insufficient balance. Please recharge your account.");
      return;
    }

    setGenerating(true);
    setShowProgressModal(true);
    setProgressValue(0);
    setErrorMessage(null);
    setGeneratedVideo(null);

    try {
      toast.info("Fetching website content...");
      setProgressValue(5);
      
      const { data: scrapeData, error: scrapeError } = await supabase.functions.invoke("firecrawl-scrape", {
        body: { url: linkUrl },
      });

      if (scrapeError || !scrapeData?.success) {
        console.warn("Scraping failed, using fallback:", scrapeError || scrapeData?.error);
      }

      const scrapedContent = {
        title: scrapeData?.data?.title || '',
        description: scrapeData?.data?.description || '',
        markdown: scrapeData?.data?.markdown || `Website URL: ${linkUrl}`,
        sourceURL: scrapeData?.data?.sourceURL || linkUrl,
      };

      setProgressValue(10);

      const aspectRatio = orientation === "portrait" ? "9:16" : "16:9";

      // Deduct credits
      const { error: deductError } = await supabase.rpc('update_user_credits', {
        p_user_id: userId,
        p_amount: currentCost,
        p_type: 'deduction',
        p_description: `Link-to-video generation (${duration})`
      });

      if (deductError) {
        throw new Error('Failed to deduct credits');
      }

      if (duration === "15sec") {
        // Single 15-sec video generation - use AI prompt generator
        const promptResult = await generateAIPrompt(scrapedContent, audioLanguage, '15sec', aspectRatio);
        const prompt = promptResult.prompt || '';

        if (!prompt) {
          throw new Error('Failed to generate video prompt');
        }

        const { data: genRecord, error: genError } = await supabase
          .from('video_generations')
          .insert({
            user_id: userId,
            image_url: linkUrl,
            caption: prompt,
            status: 'processing',
            title: scrapedContent.title || 'Link to Video',
            description: scrapedContent.description
          })
          .select()
          .single();

        if (genError || !genRecord) {
          await supabase.rpc('update_user_credits', {
            p_user_id: userId,
            p_amount: currentCost,
            p_type: 'purchase',
            p_description: 'Refund for failed link-to-video generation'
          });
          throw new Error('Failed to create generation record');
        }

        const generationId = genRecord.id;

        const { data, error } = await supabase.functions.invoke("kie-ai-video-generation", {
          body: {
            generationId,
            mode: 'text-to-video',
            prompt,
            aspectRatio,
            userId,
            duration: '15sec'
          },
        });

        if (error || !data?.success) {
          await supabase.from('video_generations').update({ status: 'failed' }).eq('id', generationId);
          await supabase.rpc('update_user_credits', {
            p_user_id: userId,
            p_amount: currentCost,
            p_type: 'purchase',
            p_description: 'Refund for failed link-to-video generation'
          });
          throw new Error(data?.error || error?.message || "Failed to generate video");
        }

        setProgressValue(15);
        pollVideoStatus(generationId);

      } else {
        // 30-sec video: Generate 2 clips and merge - use AI prompt generator
        const promptResult = await generateAIPrompt(scrapedContent, audioLanguage, '30sec', aspectRatio);
        const prompt1 = promptResult.prompt1 || '';
        const prompt2 = promptResult.prompt2 || '';

        if (!prompt1 || !prompt2) {
          throw new Error('Failed to generate video prompts for 30-sec video');
        }

        console.log('Website type detected:', promptResult.websiteType);

        // Create generation record for 30-sec video
        const { data: genRecord, error: genError } = await supabase
          .from('video_generations')
          .insert({
            user_id: userId,
            image_url: linkUrl,
            caption: `30sec: ${prompt1.substring(0, 200)}...`,
            status: 'processing',
            title: scrapedContent.title || 'Link to Video (30s)',
            description: scrapedContent.description,
            webhook_response: {
              mode: '30sec-merge',
              websiteType: promptResult.websiteType,
              prompt1,
              prompt2,
              aspectRatio,
              clip1Status: 'pending',
              clip2Status: 'pending',
              clip1Url: null,
              clip2Url: null
            }
          })
          .select()
          .single();

        if (genError || !genRecord) {
          await supabase.rpc('update_user_credits', {
            p_user_id: userId,
            p_amount: currentCost,
            p_type: 'purchase',
            p_description: 'Refund for failed 30-sec link-to-video generation'
          });
          throw new Error('Failed to create generation record');
        }

        const generationId = genRecord.id;
        setProgressValue(15);

        toast.info("Generating 2 clips for 30-second video...");

        // Start both clip generations in parallel
        const [clip1Result, clip2Result] = await Promise.all([
          supabase.functions.invoke("kie-ai-video-generation", {
            body: {
              generationId,
              mode: 'text-to-video',
              prompt: prompt1,
              aspectRatio,
              userId,
              duration: '15sec',
              clipNumber: 1
            },
          }),
          supabase.functions.invoke("kie-ai-video-generation", {
            body: {
              generationId,
              mode: 'text-to-video',
              prompt: prompt2,
              aspectRatio,
              userId,
              duration: '15sec',
              clipNumber: 2
            },
          })
        ]);

        if (clip1Result.error || !clip1Result.data?.success) {
          console.error('Clip 1 failed:', clip1Result.error);
        }
        if (clip2Result.error || !clip2Result.data?.success) {
          console.error('Clip 2 failed:', clip2Result.error);
        }

        // Update with job IDs
        const webhookData = genRecord.webhook_response as any;
        await supabase
          .from('video_generations')
          .update({
            webhook_response: {
              ...webhookData,
              clip1JobId: clip1Result.data?.jobId,
              clip2JobId: clip2Result.data?.jobId,
              clip1Status: clip1Result.data?.success ? 'processing' : 'failed',
              clip2Status: clip2Result.data?.success ? 'processing' : 'failed'
            }
          })
          .eq('id', generationId);

        if (!clip1Result.data?.success || !clip2Result.data?.success) {
          await supabase.from('video_generations').update({ status: 'failed' }).eq('id', generationId);
          await supabase.rpc('update_user_credits', {
            p_user_id: userId,
            p_amount: currentCost,
            p_type: 'purchase',
            p_description: 'Refund for failed 30-sec link-to-video generation'
          });
          throw new Error("Failed to start video generation for both clips");
        }

        setProgressValue(20);
        poll30secVideoStatus(generationId);
      }

    } catch (error: any) {
      console.error("Generation error:", error);
      setErrorMessage(error.message || "Failed to generate video");
      setProgressValue(100);
      setGenerating(false);
    }
  };

  const pollVideoStatus = (generationId: string) => {
    const startTime = Date.now();
    
    const pollInterval = setInterval(async () => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      const progressPercent = Math.min(15 + (elapsed / MAX_TIME) * 80, 95);
      setProgressValue(progressPercent);
      
      if (elapsed >= MAX_TIME) {
        clearInterval(pollInterval);
        setShowProgressModal(false);
        toast.info("Generation is taking longer than expected. Check your dashboard for status.");
        setGenerating(false);
        return;
      }

      try {
        const { data: statusData, error: statusError } = await supabase
          .from('video_generations')
          .select('status, video_url')
          .eq('id', generationId)
          .single();

        if (statusError) return;

        if (statusData?.status === 'failed') {
          clearInterval(pollInterval);
          setGenerating(false);
          setErrorMessage("Video generation failed");
          setProgressValue(100);
          return;
        }

        if (statusData?.status === 'completed' && statusData?.video_url) {
          clearInterval(pollInterval);
          setGeneratedVideo(statusData.video_url);
          setProgressValue(100);
          setGenerating(false);
          await fetchBalance(userId!);
          toast.success("Video generated successfully!");
          return;
        }
      } catch (err) {
        console.error("Status check error:", err);
      }
    }, 5000);
  };

  const poll30secVideoStatus = (generationId: string) => {
    const startTime = Date.now();
    
    const pollInterval = setInterval(async () => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      const progressPercent = Math.min(20 + (elapsed / MAX_TIME) * 75, 95);
      setProgressValue(progressPercent);
      
      if (elapsed >= MAX_TIME) {
        clearInterval(pollInterval);
        setShowProgressModal(false);
        toast.info("Generation is taking longer than expected. Check your dashboard for status.");
        setGenerating(false);
        return;
      }

      try {
        const { data: statusData, error: statusError } = await supabase
          .from('video_generations')
          .select('status, video_url, webhook_response')
          .eq('id', generationId)
          .single();

        if (statusError) return;

        if (statusData?.status === 'failed') {
          clearInterval(pollInterval);
          setGenerating(false);
          setErrorMessage("Video generation failed");
          setProgressValue(100);
          return;
        }

        if (statusData?.status === 'completed' && statusData?.video_url) {
          clearInterval(pollInterval);
          setGeneratedVideo(statusData.video_url);
          setProgressValue(100);
          setGenerating(false);
          await fetchBalance(userId!);
          toast.success("30-second video generated and merged successfully!");
          return;
        }

        // Check clip status for progress updates
        const webhookData = statusData?.webhook_response as any;
        if (webhookData?.clip1Status === 'completed' && webhookData?.clip2Status !== 'completed') {
          setProgressValue(Math.max(progressPercent, 60));
        }
        if (webhookData?.mergeStatus === 'processing') {
          setProgressValue(Math.max(progressPercent, 85));
        }
      } catch (err) {
        console.error("Status check error:", err);
      }
    }, 5000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0A0A0F] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0A0F]">
      <Header />

      <div className="container mx-auto px-4 pt-24 pb-12">
        <div className="max-w-2xl mx-auto">
          <Button
            variant="ghost"
            onClick={() => navigate('/')}
            className="mb-6 text-white hover:bg-white/10"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Dashboard
          </Button>

          <div className="bg-[#14141F] border border-[#2A2A3E] rounded-2xl p-8">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h1 className="text-2xl font-bold text-white">Link To Video</h1>
                <p className="text-white/60 mt-1">
                  Paste a website link and we'll create a promotional video for it
                </p>
              </div>

              <div className="text-right">
                <span className="text-white/60 text-sm">Your Balance:</span>
                <p className="text-xl font-bold text-primary">₹{balance}</p>
              </div>
            </div>

            <div className="space-y-6">
              <div className="space-y-2">
                <Label className="text-white">Website Link</Label>
                <div className="relative">
                  <Link className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-white/40" />
                  <Input
                    type="url"
                    placeholder="https://example.com/product"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    className="pl-10 bg-[#1F1F2E] border-[#4A4A5E] text-white placeholder:text-white/40 h-12"
                  />
                </div>
              </div>

              {/* Duration Selection */}
              <div className="space-y-3">
                <Label className="text-white">Select Duration</Label>
                <RadioGroup 
                  value={duration} 
                  onValueChange={(val) => setDuration(val as "15sec" | "30sec")} 
                  className="grid grid-cols-2 gap-3"
                >
                  <Label className="flex flex-col gap-1 p-4 bg-[#1F1F2E] border border-[#4A4A5E] rounded-lg cursor-pointer hover:border-primary transition-colors [&:has(:checked)]:border-primary [&:has(:checked)]:bg-primary/10 text-white">
                    <div className="flex items-center gap-3">
                      <RadioGroupItem value="15sec" className="text-primary" />
                      <span className="font-semibold">15 Seconds</span>
                    </div>
                    <span className="text-primary font-bold ml-7">₹{COST_15SEC}</span>
                  </Label>
                  <Label className="flex flex-col gap-1 p-4 bg-[#1F1F2E] border border-[#4A4A5E] rounded-lg cursor-pointer hover:border-primary transition-colors [&:has(:checked)]:border-primary [&:has(:checked)]:bg-primary/10 text-white">
                    <div className="flex items-center gap-3">
                      <RadioGroupItem value="30sec" className="text-primary" />
                      <span className="font-semibold">30 Seconds</span>
                    </div>
                    <span className="text-primary font-bold ml-7">₹{COST_30SEC}</span>
                  </Label>
                </RadioGroup>
              </div>

              <div className="space-y-3">
                <Label className="text-white">Select Orientation</Label>
                <RadioGroup 
                  value={orientation} 
                  onValueChange={(val) => setOrientation(val as "landscape" | "portrait")} 
                  className="grid grid-cols-2 gap-3"
                >
                  <Label className="flex items-center gap-3 p-4 bg-[#1F1F2E] border border-[#4A4A5E] rounded-lg cursor-pointer hover:border-primary transition-colors [&:has(:checked)]:border-primary [&:has(:checked)]:bg-primary/10 text-white">
                    <RadioGroupItem value="landscape" className="text-primary" />
                    Landscape (16:9)
                  </Label>
                  <Label className="flex items-center gap-3 p-4 bg-[#1F1F2E] border border-[#4A4A5E] rounded-lg cursor-pointer hover:border-primary transition-colors [&:has(:checked)]:border-primary [&:has(:checked)]:bg-primary/10 text-white">
                    <RadioGroupItem value="portrait" className="text-primary" />
                    Portrait (9:16)
                  </Label>
                </RadioGroup>
              </div>

              <div className="space-y-3">
                <Label className="text-white">Select Voice Language</Label>
                <RadioGroup value={audioLanguage} onValueChange={setAudioLanguage} className="grid grid-cols-2 gap-3">
                  {audioLanguages.map((lang) => (
                    <Label key={lang.value} className="flex items-center gap-3 p-4 bg-[#1F1F2E] border border-[#4A4A5E] rounded-lg cursor-pointer hover:border-primary transition-colors [&:has(:checked)]:border-primary [&:has(:checked)]:bg-primary/10 text-white">
                      <RadioGroupItem value={lang.value} className="text-primary" />
                      {lang.label}
                    </Label>
                  ))}
                </RadioGroup>
              </div>

              <div className="flex items-center justify-between p-4 bg-[#1F1F2E] rounded-lg">
                <div className="text-white/60">
                  <span className="block text-sm">Video Duration:</span>
                  <span className="text-white font-semibold">{duration === "30sec" ? "30 Seconds" : "15 Seconds"}</span>
                </div>
                <div className="text-right">
                  <span className="block text-white/60 text-sm">Cost:</span>
                  <span className="text-primary font-bold text-xl">₹{currentCost}</span>
                </div>
              </div>

              <Button
                onClick={handleGenerate}
                disabled={generating || balance < currentCost || !linkUrl.trim()}
                className="w-full h-14 text-lg font-semibold bg-primary hover:bg-primary/90"
              >
                {generating ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>Generate Video - ₹{currentCost}</>
                )}
              </Button>

              {balance < currentCost && (
                <p className="text-center text-destructive text-sm">
                  Insufficient balance. Please recharge to continue.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <ProgressModal
        open={showProgressModal}
        onOpenChange={setShowProgressModal}
        progress={progressValue}
        videoUrl={generatedVideo}
        errorMessage={errorMessage}
        generating={generating}
      />
    </div>
  );
};

export default LinkToVideo;
