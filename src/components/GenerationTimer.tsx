import { useState, useEffect } from 'react';
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Clock, CheckCircle, XCircle } from 'lucide-react';

interface GenerationTimerProps {
  isActive: boolean;
  onTimeout: () => void;
  onComplete: () => void;
  maxDuration: number; // in seconds (300 = 5 minutes)
}

export const GenerationTimer = ({ isActive, onTimeout, onComplete, maxDuration = 300 }: GenerationTimerProps) => {
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [status, setStatus] = useState<'running' | 'completed' | 'timeout'>('running');

  useEffect(() => {
    if (!isActive) {
      setTimeElapsed(0);
      setStatus('running');
      return;
    }

    const interval = setInterval(() => {
      setTimeElapsed((prev) => {
        const newTime = prev + 1;
        
        if (newTime >= maxDuration) {
          setStatus('timeout');
          onTimeout();
          return maxDuration;
        }
        
        return newTime;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isActive, maxDuration, onTimeout]);

  useEffect(() => {
    if (isActive && status === 'running') {
      // This will be triggered externally when video is complete
    }
  }, [isActive, status]);

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const getProgressPercentage = (timeElapsed: number, maxDuration: number) => {
    const twoMinutes = 120; // 2 minutes in seconds
    
    if (timeElapsed <= twoMinutes) {
      // First 2 minutes: 0% to 70%
      return (timeElapsed / twoMinutes) * 70;
    } else {
      // Remaining 3 minutes: 70% to 100%
      const remainingTime = timeElapsed - twoMinutes;
      const remainingDuration = maxDuration - twoMinutes;
      return 70 + (remainingTime / remainingDuration) * 30;
    }
  };

  const progressPercentage = getProgressPercentage(timeElapsed, maxDuration);

  if (!isActive) return null;

  return (
    <Card className="p-6 border-border/20 backdrop-blur-sm" style={{ background: 'var(--gradient-card)' }}>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            {status === 'running' && <Clock className="h-5 w-5 text-accent animate-pulse" />}
            {status === 'completed' && <CheckCircle className="h-5 w-5 text-green-500" />}
            {status === 'timeout' && <XCircle className="h-5 w-5 text-red-500" />}
            
            <span className="text-sm font-medium text-foreground">
              {status === 'running' && 'Generating your video...'}
              {status === 'completed' && 'Video ready!'}
              {status === 'timeout' && 'Generation timeout'}
            </span>
          </div>
          
          <span className="text-sm text-muted-foreground">
            {formatTime(timeElapsed)} / {formatTime(maxDuration)}
          </span>
        </div>
        
        <Progress 
          value={progressPercentage} 
          className="h-2" 
        />
        
        <div className="text-xs text-muted-foreground text-center">
          {status === 'running' && 'Please wait while we generate your video. This may take up to 5 minutes.'}
          {status === 'completed' && 'Your video has been generated successfully!'}
          {status === 'timeout' && 'Generation took longer than expected. Please try again.'}
        </div>
      </div>
    </Card>
  );
};