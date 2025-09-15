import { useState, useRef, useEffect } from 'react';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Card } from '@/components/ui/card';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel';
import { Play, Pause } from 'lucide-react';

const VideoSamples = () => {
  const [playingVideo, setPlayingVideo] = useState<number | null>(null);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  const videos = [
    { id: 1, src: '/videos/sample1.mp4', title: 'Sample Video 1' },
    { id: 2, src: '/videos/sample2.mp4', title: 'Man in Gym' },
    { id: 3, src: '/videos/sample3.mp4', title: 'Red Dress Girl' }
  ];

  const handleVideoClick = (videoId: number) => {
    if (playingVideo === videoId) {
      // Pause current video
      const currentVideo = videoRefs.current[videoId - 1];
      if (currentVideo) {
        currentVideo.pause();
      }
      setPlayingVideo(null);
    } else {
      // Pause all other videos first
      videoRefs.current.forEach((video) => {
        if (video) {
          video.pause();
        }
      });
      
      // Play selected video
      const selectedVideo = videoRefs.current[videoId - 1];
      if (selectedVideo) {
        selectedVideo.play();
      }
      setPlayingVideo(videoId);
    }
  };

  useEffect(() => {
    // Add event listeners to handle video end
    videoRefs.current.forEach((video, index) => {
      if (video) {
        const handleEnded = () => {
          setPlayingVideo(null);
        };
        video.addEventListener('ended', handleEnded);
        
        return () => {
          video.removeEventListener('ended', handleEnded);
        };
      }
    });
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container mx-auto px-4 py-8">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-foreground mb-4">Video Samples</h1>
          <p className="text-xl text-muted-foreground">
            Explore sample videos created with our UGC AI technology
          </p>
        </div>

        <div className="max-w-md mx-auto">
          <Carousel className="w-full">
            <CarouselContent>
              {videos.map((video, index) => (
                <CarouselItem key={video.id}>
                  <Card className="p-4 bg-card border border-border">
                    <div className="relative aspect-[9/16] mb-4 bg-muted rounded-lg overflow-hidden">
                      <video
                        ref={(el) => (videoRefs.current[index] = el)}
                        className="w-full h-full object-cover cursor-pointer"
                        onClick={() => handleVideoClick(video.id)}
                        onPlay={() => setPlayingVideo(video.id)}
                        onPause={() => setPlayingVideo(null)}
                      >
                        <source src={video.src} type="video/mp4" />
                        Your browser does not support the video tag.
                      </video>
                      
                      {/* Play/Pause overlay */}
                      <div 
                        className="absolute inset-0 flex items-center justify-center bg-black/20 cursor-pointer hover:bg-black/30 transition-colors"
                        onClick={() => handleVideoClick(video.id)}
                      >
                        {playingVideo === video.id ? (
                          <Pause className="h-16 w-16 text-white" />
                        ) : (
                          <Play className="h-16 w-16 text-white" />
                        )}
                      </div>
                    </div>
                    
                    <h3 className="text-lg font-semibold text-foreground text-center">
                      {video.title}
                    </h3>
                  </Card>
                </CarouselItem>
              ))}
            </CarouselContent>
            <CarouselPrevious />
            <CarouselNext />
          </Carousel>
        </div>
      </main>

      {/* Call to Action */}
      <section className="w-full bg-gradient-card py-8 px-4">
        <div className="container mx-auto">
          <a
            href="https://aiagentcourses.in/product/ugc-ai-video-agent-10-users-handling-with-website/"
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full bg-primary hover:bg-primary/90 rounded-lg px-8 py-6 text-primary-foreground font-semibold text-lg text-center transition-all duration-300 hover:scale-[1.01] shadow-elegant"
          >
            You Can Buy This Business Model From Us
          </a>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default VideoSamples;