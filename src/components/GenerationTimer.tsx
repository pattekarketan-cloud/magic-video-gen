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
  const [status, setStatus] = useState<'running' | 'completed' | 'timeout' | 'extended'>('running');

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
          // For 32sec videos (maxDuration = 900), extend for 5 more minutes
          if (maxDuration === 900 && newTime < maxDuration + 300) { // Additional 5 minutes
            if (newTime === maxDuration) {
              setStatus('extended'); // Switch to extended status at 15 minutes
            }
            return newTime;
          }
          
          // For other durations or after extended time, timeout
          if (newTime >= maxDuration + (maxDuration === 900 ? 300 : 0)) {
            setStatus('timeout');
            onTimeout();
            return newTime;
          }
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
    // For 32sec videos with extended wait time
    if (maxDuration === 900) {
      if (timeElapsed >= maxDuration) {
        return 100; // Show 100% once we reach 15 minutes
      }
    }
    
    const tenMinutes = 600; // 10 minutes in seconds
    
    if (timeElapsed <= tenMinutes) {
      // First 10 minutes: 0% to 70%
      return (timeElapsed / tenMinutes) * 70;
    } else {
      // Remaining time: 70% to 100%
      const remainingTime = timeElapsed - tenMinutes;
      const remainingDuration = maxDuration - tenMinutes;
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
            {status === 'extended' && <Clock className="h-5 w-5 text-yellow-500 animate-pulse" />}
            {status === 'completed' && <CheckCircle className="h-5 w-5 text-green-500" />}
            {status === 'timeout' && <XCircle className="h-5 w-5 text-red-500" />}
            
            <span className="text-sm font-medium text-foreground">
              {status === 'running' && 'Generating your video...'}
              {status === 'extended' && 'Almost done, please wait...'}
              {status === 'completed' && 'Video ready!'}
              {status === 'timeout' && 'Generation timeout'}
            </span>
          </div>
          
          <span className="text-sm text-muted-foreground">
            {status === 'extended' 
              ? `${formatTime(timeElapsed)} / ${formatTime(maxDuration + 300)}` 
              : `${formatTime(timeElapsed)} / ${formatTime(maxDuration)}`}
          </span>
        </div>
        
        <Progress 
          value={progressPercentage} 
          className="h-2" 
        />
        
        <div className="text-xs text-muted-foreground text-center">
          {status === 'running' && 'Please wait while we generate your video. This may take up to 20 minutes.'}
          {status === 'extended' && 'Generation is taking longer than usual, but still processing...'}
          {status === 'completed' && 'Your video has been generated successfully!'}
          {status === 'timeout' && 'Generation took longer than expected. Please try again.'}
        </div>
      </div>
    </Card>
  );
};