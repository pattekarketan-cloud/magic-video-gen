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

  const generatePrompt15sec = (
    scrapedContent: { title: string; description: string; markdown: string; sourceURL: string },
    language: string
  ) => {
    const { title, description, markdown, sourceURL } = scrapedContent;
    const excerpt = clamp(cleanText(markdown || ""), 900);

    const prompt = `Create a high-quality promotional video for the product/service described below.

Source URL: ${sourceURL}
Title: ${title || "Not available"}
Description: ${description || "Not available"}
Key content excerpt: ${excerpt || "Not available"}

Create a short, engaging promotional video with this structure:
1) 0–3s: Hook + main value proposition (on-screen text)
2) 3–10s: Show product/service + 2–3 benefits explicitly found in the excerpt
3) 10–15s: Strong CTA (Visit website / Buy now / Learn more)

Voiceover:
- Language: ${language}
- Tone: Professional, confident, promotional
- Use ONLY product name/features that are present in the excerpt/title/description.

Visual style:
- High resolution, studio-quality lighting
- No real people unless required by the product

Rules:
- Do NOT invent features
- Do NOT use anything not present in the excerpt/title/description`;

    return clamp(prompt, 1900);
  };

  // Generate two prompts for 30-sec video that will merge seamlessly as ONE continuous video
  const generatePrompts30sec = (
    scrapedContent: { title: string; description: string; markdown: string; sourceURL: string },
    language: string
  ): { prompt1: string; prompt2: string } => {
    const { title, description, markdown, sourceURL } = scrapedContent;
    const excerpt = clamp(cleanText(markdown || ""), 500);

    // Create a shared visual identity to ensure consistency
    const sharedVisualIdentity = `
CRITICAL VISUAL CONTINUITY REQUIREMENTS:
- Background: Pure white or soft gradient (#ffffff to #f5f5f5) studio backdrop
- Lighting: Bright, even, professional studio lighting with soft shadows
- Color palette: Use ONLY the brand colors visible in the product/logo
- Camera style: Static or slow cinematic movements only
- No text overlays except subtle product name/logo
- Product should always be centered and prominent
- Maintain EXACT same visual style, lighting, and color grading as the other clip`;

    const productName = title || "the product";

    const prompt1 = `Create a 15-SECOND promotional video clip. This is PART 1 of a 2-part video that will be merged together.

Product: ${productName}
Source: ${sourceURL}
Details: ${excerpt || description || "Premium product"}

STRUCTURE (0-15 seconds):
0-4s: Open with the product elegantly appearing/rotating on white backdrop. Smooth zoom in.
4-10s: Show the product from multiple angles. Highlight 2 key features with subtle motion.
10-15s: IMPORTANT - End with a wide shot of the product, camera slowly pulling back. The product should be centered and stable for seamless transition.

VOICEOVER (${language}):
- Professional, warm, confident tone
- Introduce the product name clearly
- Mention 2 key benefits
- END the voiceover with a pause or transitional word like "and..." or leave a brief silence

${sharedVisualIdentity}

CRITICAL FOR SEAMLESS MERGE:
- Last 2 seconds must show product on clean white/neutral background
- Camera must be stable or slowly moving outward
- No abrupt movements or scene changes at the end
- Audio should fade slightly or have a natural pause at 15 seconds`;

    const prompt2 = `Create a 15-SECOND promotional video clip. This is PART 2 of a 2-part video that will be merged together.

Product: ${productName}
Source: ${sourceURL}
Details: ${excerpt || description || "Premium product"}

STRUCTURE (0-15 seconds):
0-3s: IMPORTANT - Start with the product on white backdrop, camera slowly zooming in from a wide shot. Match the ending of Part 1.
3-10s: Continue showcasing the product. Show usage scenarios or additional 2-3 benefits.
10-15s: Strong closing with product prominently displayed. Add call-to-action visually if appropriate.

VOICEOVER (${language}):
- SAME voice, tone, and style as Part 1
- Continue naturally as if no break happened
- Start mid-sentence or with a connecting word like "Plus..." or "And that's not all..."
- End with clear call-to-action

${sharedVisualIdentity}

CRITICAL FOR SEAMLESS MERGE:
- First 2 seconds must match Part 1's ending (product on clean background, similar framing)
- Camera movement should complement Part 1's ending (if Part 1 ended zooming out, start zooming in)
- Audio should start smoothly, matching Part 1's volume and tone
- Maintain IDENTICAL visual style - same lighting, colors, and backdrop`;

    return {
      prompt1: clamp(prompt1, 1900),
      prompt2: clamp(prompt2, 1900)
    };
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
        // Single 15-sec video generation
        const prompt = generatePrompt15sec(scrapedContent, audioLanguage);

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
        // 30-sec video: Generate 2 clips and merge
        const { prompt1, prompt2 } = generatePrompts30sec(scrapedContent, audioLanguage);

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
