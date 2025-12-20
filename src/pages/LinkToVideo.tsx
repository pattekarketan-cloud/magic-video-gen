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
  const [audioLanguage, setAudioLanguage] = useState("Indian Male Hindi");
  const [generating, setGenerating] = useState(false);
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [progressValue, setProgressValue] = useState(0);
  const [generatedVideo, setGeneratedVideo] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const COST = 50;
  const MAX_TIME = 420;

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

  const generatePrompt = (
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

    if (balance < COST) {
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

      const prompt = generatePrompt(scrapedContent, audioLanguage);
      const aspectRatio = orientation === "portrait" ? "9:16" : "16:9";

      // First, deduct credits
      const { error: deductError } = await supabase.rpc('update_user_credits', {
        p_user_id: userId,
        p_amount: COST,
        p_type: 'deduction',
        p_description: 'Link-to-video generation'
      });

      if (deductError) {
        throw new Error('Failed to deduct credits');
      }

      // Create a video generation record
      const { data: genRecord, error: genError } = await supabase
        .from('video_generations')
        .insert({
          user_id: userId,
          image_url: linkUrl, // Store the link URL
          caption: prompt,
          status: 'processing',
          title: scrapedContent.title || 'Link to Video',
          description: scrapedContent.description
        })
        .select()
        .single();

      if (genError || !genRecord) {
        // Refund credits if record creation fails
        await supabase.rpc('update_user_credits', {
          p_user_id: userId,
          p_amount: COST,
          p_type: 'purchase',
          p_description: 'Refund for failed link-to-video generation'
        });
        throw new Error('Failed to create generation record');
      }

      const generationId = genRecord.id;

      // Call the kie-ai-video-generation function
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
        // Update status to failed
        await supabase
          .from('video_generations')
          .update({ status: 'failed' })
          .eq('id', generationId);
          
        // Refund credits
        await supabase.rpc('update_user_credits', {
          p_user_id: userId,
          p_amount: COST,
          p_type: 'purchase',
          p_description: 'Refund for failed link-to-video generation'
        });
        
        throw new Error(data?.error || error?.message || "Failed to generate video");
      }

      setProgressValue(15);

      // Poll for video status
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
          // Check database for status
          const { data: statusData, error: statusError } = await supabase
            .from('video_generations')
            .select('status, video_url')
            .eq('id', generationId)
            .single();

          if (statusError) {
            console.error('Status check error:', statusError);
            return;
          }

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
            await fetchBalance(userId);
            toast.success("Video generated successfully!");
            return;
          }
        } catch (err) {
          console.error("Status check error:", err);
        }
      }, 5000);

    } catch (error: any) {
      console.error("Generation error:", error);
      setErrorMessage(error.message || "Failed to generate video");
      setProgressValue(100);
      setGenerating(false);
    }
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
                  <span className="text-white font-semibold">15 Seconds</span>
                </div>
                <div className="text-right">
                  <span className="block text-white/60 text-sm">Cost:</span>
                  <span className="text-primary font-bold text-xl">₹{COST}</span>
                </div>
              </div>

              <Button
                onClick={handleGenerate}
                disabled={generating || balance < COST || !linkUrl.trim()}
                className="w-full h-14 text-lg font-semibold bg-primary hover:bg-primary/90"
              >
                {generating ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>Generate Video - ₹{COST}</>
                )}
              </Button>

              {balance < COST && (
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
