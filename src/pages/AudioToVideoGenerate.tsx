import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Download, ArrowLeft } from "lucide-react";

export default function AudioToVideoGenerate() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [prompt, setPrompt] = useState("A person talking naturally.");
  const [isGenerating, setIsGenerating] = useState(false);
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [progress, setProgress] = useState(0);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [balance, setBalance] = useState<number>(0);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [generationId, setGenerationId] = useState<string | null>(null);
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(null);

  const avatarSrc = location.state?.avatarSrc;

  useEffect(() => {
    if (!avatarSrc || !user) {
      navigate("/audio-to-video");
    }
  }, [avatarSrc, user, navigate]);

  useEffect(() => {
    fetchBalance();
  }, [user]);

  const fetchBalance = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("profiles")
      .select("credits")
      .eq("user_id", user.id)
      .single();

    if (!error && data) {
      setBalance(data.credits || 0);
    }
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("audio/")) {
      toast.error("Please upload an audio file");
      return;
    }

    // Check file duration (optional - client-side check)
    const audio = new Audio();
    audio.src = URL.createObjectURL(file);
    audio.onloadedmetadata = () => {
      if (audio.duration > 14) {
        toast.error("Audio file must be 14 seconds or less");
        setAudioFile(null);
        return;
      }
      setAudioFile(file);
      toast.success("Audio file uploaded successfully");
    };
  };

  const convertFileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const pollVideoStatus = async (taskId: string, generationId: string) => {
    let attempts = 0;
    const maxAttempts = 180; // 15 minutes (5 seconds * 180)

    const poll = async () => {
      attempts++;
      
      if (attempts > maxAttempts) {
        clearInterval(pollingInterval!);
        setIsGenerating(false);
        setShowProgressModal(false);
        toast.error("Video generation timed out");
        return;
      }

      try {
        const { data, error } = await supabase.functions.invoke('check-video-status-kie', {
          body: { taskId, generationId, userId: user!.id }
        });

        if (error) throw error;

        const progressPercent = Math.min(95, (attempts / maxAttempts) * 100);
        setProgress(progressPercent);

        if (data.status === 'completed') {
          clearInterval(pollingInterval!);
          setProgress(100);
          setGeneratedVideoUrl(data.videoUrl);
          setIsGenerating(false);
          toast.success("Video generated successfully!");
          await fetchBalance();
        } else if (data.status === 'failed') {
          clearInterval(pollingInterval!);
          setIsGenerating(false);
          setShowProgressModal(false);
          toast.error("Video generation failed. Balance refunded.");
          await fetchBalance();
        }
      } catch (error) {
        console.error("Error polling status:", error);
      }
    };

    const intervalId = setInterval(poll, 5000);
    setPollingInterval(intervalId);
    poll(); // Initial poll
  };

  const handleGenerate = async () => {
    if (!audioFile) {
      toast.error("Please upload an audio file");
      return;
    }

    if (balance < 40) {
      toast.error("Insufficient balance. You need ₹40 to generate a video.");
      return;
    }

    setIsGenerating(true);
    setShowProgressModal(true);
    setProgress(0);
    setGeneratedVideoUrl(null);

    try {
      // Convert files to base64
      const avatarBase64 = avatarSrc.startsWith("data:") 
        ? avatarSrc 
        : await fetch(avatarSrc).then(r => r.blob()).then(blob => convertFileToBase64(new File([blob], "avatar.png", { type: "image/png" })));
      
      const audioBase64 = await convertFileToBase64(audioFile);

      // Call generation function
      const { data, error } = await supabase.functions.invoke('generate-video-kie', {
        body: {
          avatarFile: avatarBase64,
          audioFile: audioBase64,
          prompt,
          userId: user!.id
        }
      });

      if (error) throw error;

      setTaskId(data.taskId);
      setGenerationId(data.generationId);
      toast.success("Video generation started!");

      // Start polling for status
      pollVideoStatus(data.taskId, data.generationId);

    } catch (error: any) {
      console.error("Generation error:", error);
      setIsGenerating(false);
      setShowProgressModal(false);
      toast.error(error.message || "Failed to start video generation");
    }
  };

  const handleDownload = () => {
    if (!generatedVideoUrl) return;
    
    const link = document.createElement('a');
    link.href = generatedVideoUrl;
    link.download = `generated-video-${Date.now()}.mp4`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Download started!");
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto space-y-8">
          <Button
            variant="ghost"
            onClick={() => navigate("/audio-to-video")}
            className="mb-4"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Avatar Selection
          </Button>

          <div className="text-center space-y-4">
            <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">
              Generate Your Video
            </h1>
            <p className="text-lg text-muted-foreground">
              Upload your audio and customize your video generation
            </p>
            <div className="flex items-center justify-center gap-2 text-sm">
              <span className="text-muted-foreground">Your Balance:</span>
              <span className="font-semibold text-primary">₹{balance.toFixed(2)}</span>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            <Card className="p-6 space-y-6">
              <div>
                <h2 className="text-xl font-semibold mb-4">Selected Avatar</h2>
                <div className="aspect-[3/4] rounded-lg overflow-hidden">
                  <img
                    src={avatarSrc}
                    alt="Selected avatar"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </Card>

            <Card className="p-6 space-y-6">
              <div className="space-y-4">
                <div>
                  <Label htmlFor="audio-upload">
                    Audio File <span className="text-destructive">*</span>
                  </Label>
                  <p className="text-sm text-muted-foreground mb-2">
                    Maximum 14 seconds
                  </p>
                  <Input
                    id="audio-upload"
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioUpload}
                  />
                  {audioFile && (
                    <p className="text-sm text-muted-foreground mt-2">
                      ✓ {audioFile.name}
                    </p>
                  )}
                </div>

                <div>
                  <Label htmlFor="prompt">Prompt (Optional)</Label>
                  <Textarea
                    id="prompt"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Describe how the person should look..."
                    rows={3}
                  />
                </div>

                <Button
                  onClick={handleGenerate}
                  disabled={isGenerating || !audioFile}
                  className="w-full"
                  size="lg"
                >
                  {isGenerating ? "Generating..." : "Generate Video (₹40)"}
                </Button>

                <p className="text-xs text-muted-foreground text-center">
                  This will deduct ₹40 from your balance
                </p>
              </div>
            </Card>
          </div>
        </div>
      </main>

      <Footer />

      <Dialog open={showProgressModal} onOpenChange={setShowProgressModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {generatedVideoUrl ? "Video Generated!" : "Generating Video..."}
            </DialogTitle>
          </DialogHeader>
          
          {generatedVideoUrl ? (
            <div className="space-y-4">
              <video
                src={generatedVideoUrl}
                controls
                className="w-full rounded-lg"
              />
              <Button onClick={handleDownload} className="w-full">
                <Download className="mr-2 h-4 w-4" />
                Download Video
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <Progress value={progress} />
              <p className="text-sm text-muted-foreground text-center">
                {progress.toFixed(0)}% - Please wait while we generate your video...
              </p>
              <p className="text-xs text-muted-foreground text-center">
                This may take several minutes
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}