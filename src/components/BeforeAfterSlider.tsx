import { useState, useRef, useEffect } from 'react';
import { Card } from '@/components/ui/card';

interface BeforeAfterSliderProps {
  beforeSrc: string;
  afterSrc: string;
  isVideo?: boolean;
  beforeIsVideo?: boolean;
  afterIsVideo?: boolean;
  aspectRatio: string;
  title: string;
}

export const BeforeAfterSlider = ({ 
  beforeSrc, 
  afterSrc, 
  isVideo = false,
  beforeIsVideo,
  afterIsVideo,
  aspectRatio,
  title 
}: BeforeAfterSliderProps) => {
  // Determine if before/after are videos based on explicit props or the general isVideo prop
  const isBeforeVideo = beforeIsVideo !== undefined ? beforeIsVideo : isVideo;
  const isAfterVideo = afterIsVideo !== undefined ? afterIsVideo : isVideo;
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMove = (clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const percentage = (x / rect.width) * 100;
    setSliderPosition(Math.min(Math.max(percentage, 0), 100));
  };

  const handleMouseDown = () => setIsDragging(true);
  const handleMouseUp = () => setIsDragging(false);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    handleMove(e.clientX);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging) return;
    handleMove(e.touches[0].clientX);
  };

  useEffect(() => {
    const handleGlobalMouseUp = () => setIsDragging(false);
    window.addEventListener('mouseup', handleGlobalMouseUp);
    return () => window.removeEventListener('mouseup', handleGlobalMouseUp);
  }, []);

  return (
    <Card className="overflow-hidden">
      <div className="p-4">
        <h3 className="text-lg font-semibold mb-2">{title}</h3>
        <p className="text-sm text-muted-foreground mb-4">Aspect Ratio: {aspectRatio}</p>
      </div>
      
      <div
        ref={containerRef}
        className="relative select-none cursor-ew-resize"
        onMouseMove={handleMouseMove}
        onTouchMove={handleTouchMove}
        onMouseDown={handleMouseDown}
        onTouchStart={handleMouseDown}
        onMouseUp={handleMouseUp}
        onTouchEnd={handleMouseUp}
      >
        {/* Before (Right side) */}
        <div className="relative w-full">
          {isBeforeVideo ? (
            <video
              src={beforeSrc}
              className="w-full h-auto block"
              loop
              muted
              playsInline
            />
          ) : (
            <img
              src={beforeSrc}
              alt="Before"
              className="w-full h-auto block object-cover"
              style={{
                aspectRatio: aspectRatio === '16:9' ? '16/9' : aspectRatio === '9:16' ? '9/16' : aspectRatio === '1:1' ? '1/1' : aspectRatio === '3:4' ? '3/4' : '4/3'
              }}
            />
          )}
          <div className="absolute top-4 right-4 bg-background/80 backdrop-blur-sm px-3 py-1 rounded-full text-sm font-medium">
            Before
          </div>
        </div>

        {/* After (Left side - overlay) */}
        <div
          className="absolute top-0 left-0 overflow-hidden"
          style={{ 
            width: `${sliderPosition}%`,
            height: '100%'
          }}
        >
          {isAfterVideo ? (
            <video
              src={afterSrc}
              className="block object-cover"
              style={{ 
                width: containerRef.current ? `${containerRef.current.offsetWidth}px` : '100%',
                height: '100%',
                objectPosition: 'left center',
                maxWidth: 'none'
              }}
              loop
              muted
              playsInline
            />
          ) : (
            <img
              src={afterSrc}
              alt="After"
              className="block"
              style={{ 
                width: containerRef.current ? `${containerRef.current.offsetWidth}px` : '100%',
                height: 'auto',
                maxWidth: 'none',
                display: 'block'
              }}
            />
          )}
          <div className="absolute top-4 left-4 bg-primary text-primary-foreground px-3 py-1 rounded-full text-sm font-medium z-10">
            After
          </div>
        </div>

        {/* Slider Handle */}
        <div
          className="absolute top-0 bottom-0 w-1 bg-primary cursor-ew-resize"
          style={{ left: `${sliderPosition}%`, transform: 'translateX(-50%)' }}
        >
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 bg-primary rounded-full shadow-lg flex items-center justify-center">
            <div className="flex gap-1">
              <div className="w-0.5 h-4 bg-primary-foreground rounded"></div>
              <div className="w-0.5 h-4 bg-primary-foreground rounded"></div>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
};
