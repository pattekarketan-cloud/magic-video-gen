import { Download, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';

const DOWNLOAD_URL = 'https://drive.google.com/uc?export=download&id=1IOINgqhaffMWqHq5JqXi6Ll74Dj5ai8W';

export const AppDownloadBanner = () => {
  const handleDownload = () => {
    window.open(DOWNLOAD_URL, '_blank');
  };

  return (
    <div className="rounded-2xl bg-gradient-to-br from-green-500/20 via-emerald-500/10 to-transparent p-5 border border-green-500/20 animate-fade-in">
      <div className="flex items-center gap-3 mb-3">
        <div className="h-12 w-12 rounded-xl bg-green-500/20 flex items-center justify-center">
          <Smartphone className="h-6 w-6 text-green-500" />
        </div>
        <div>
          <h3 className="font-semibold text-foreground text-base">Download Our Android App</h3>
          <p className="text-xs text-muted-foreground">Get the best experience on mobile</p>
        </div>
      </div>
      
      <Button 
        onClick={handleDownload}
        className="w-full bg-green-500 hover:bg-green-600 text-white rounded-xl h-11 gap-2 font-medium"
      >
        <Download className="h-4 w-4" />
        Download Now
      </Button>
    </div>
  );
};
