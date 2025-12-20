import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Download, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface ProgressModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  progress: number;
  videoUrl: string | null;
  errorMessage: string | null;
  generating: boolean;
}

const ProgressModal = ({
  open,
  onOpenChange,
  progress,
  videoUrl,
  errorMessage,
  generating,
}: ProgressModalProps) => {
  const handleDownload = async () => {
    if (!videoUrl) return;
    
    try {
      const response = await fetch(videoUrl, { mode: 'cors' });
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = `link-to-video-${Date.now()}.mp4`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        
        toast.success("Download started!");
        return;
      }
      throw new Error('Fetch failed');
    } catch (error) {
      console.log('Fetch download failed, opening in new tab:', error);
      window.open(videoUrl, '_blank');
      toast.info("Video opened in new tab. Right-click and 'Save video as' to download.");
    }
  };

  const getStatusIcon = () => {
    if (errorMessage) return <XCircle className="h-5 w-5 text-destructive" />;
    if (videoUrl) return <CheckCircle className="h-5 w-5 text-green-500" />;
    return <Loader2 className="h-5 w-5 animate-spin text-primary" />;
  };

  const getStatusText = () => {
    if (errorMessage) return "Generation Failed";
    if (videoUrl) return "Video Generated!";
    return "Generating Video...";
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-[#14141F] border-[#2A2A3E] text-white">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-white">
            {getStatusIcon()}
            {getStatusText()}
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {errorMessage ? (
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
              <p className="text-sm text-destructive">{errorMessage}</p>
            </div>
          ) : videoUrl ? (
            <div className="space-y-4">
              <video
                src={videoUrl}
                controls
                className="w-full rounded-lg"
                autoPlay
                muted
              />
              <Button onClick={handleDownload} className="w-full bg-primary hover:bg-primary/90">
                <Download className="mr-2 h-4 w-4" />
                Download Video
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-white/70">Progress</span>
                  <span className="text-white">{Math.round(progress)}%</span>
                </div>
                <Progress value={progress} className="h-2" />
              </div>
              <p className="text-sm text-white/50 text-center">
                This may take up to 7 minutes. Please keep this window open.
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ProgressModal;
