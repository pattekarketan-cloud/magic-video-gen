import { useState, useEffect } from 'react';
import { Download, X, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';

const DOWNLOAD_URL = 'https://drive.google.com/uc?export=download&id=1IOINgqhaffMWqHq5JqXi6Ll74Dj5ai8W';
const SHOW_AFTER_SECONDS = 30;

export const AppDownloadNotification = () => {
  const [isVisible, setIsVisible] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    // Check if already dismissed in this session
    const dismissed = sessionStorage.getItem('app-download-dismissed');
    if (dismissed) {
      setIsDismissed(true);
      return;
    }

    // Show notification after 30 seconds
    const timer = setTimeout(() => {
      setIsVisible(true);
    }, SHOW_AFTER_SECONDS * 1000);

    return () => clearTimeout(timer);
  }, []);

  const handleDownload = () => {
    window.open(DOWNLOAD_URL, '_blank');
    handleDismiss();
  };

  const handleDismiss = () => {
    setIsVisible(false);
    setIsDismissed(true);
    sessionStorage.setItem('app-download-dismissed', 'true');
  };

  if (!isVisible || isDismissed) return null;

  return (
    <div className="fixed top-16 left-4 right-4 z-50 animate-slide-up-fade">
      <div className="bg-card border border-green-500/30 rounded-2xl p-4 shadow-xl shadow-green-500/10">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-green-500/20 flex items-center justify-center flex-shrink-0 animate-bounce-in">
            <Smartphone className="h-5 w-5 text-green-500" />
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="font-semibold text-foreground text-sm">Download Our Android App</h4>
                <p className="text-xs text-muted-foreground mt-0.5">Better experience, faster access!</p>
              </div>
              <button
                onClick={handleDismiss}
                className="text-muted-foreground hover:text-foreground transition-colors p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            
            <Button 
              onClick={handleDownload}
              size="sm"
              className="mt-3 bg-green-500 hover:bg-green-600 text-white rounded-lg h-9 gap-1.5 text-xs font-medium"
            >
              <Download className="h-3.5 w-3.5" />
              Download Now
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
