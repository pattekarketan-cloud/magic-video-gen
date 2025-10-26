import { useEffect, useRef } from 'react';
import { BeforeAfterSlider } from './BeforeAfterSlider';
import before11 from '@/assets/showcase/before-1-1.jpg';
import after11 from '@/assets/showcase/after-1-1.jpg';
import before169 from '@/assets/showcase/before-16-9.jpg';
import after169 from '@/assets/showcase/after-16-9.jpg';
import before916 from '@/assets/showcase/before-9-16.jpg';
import after916 from '@/assets/showcase/after-9-16.jpg';
import before34 from '@/assets/showcase/before-3-4.jpg';
import after34 from '@/assets/showcase/after-3-4.jpg';
import before43 from '@/assets/showcase/before-4-3.jpg';
import after43 from '@/assets/showcase/after-4-3.jpg';
import thumbnailBefore from '@/assets/showcase/thumbnail-before.jpg';
import thumbnailAfter from '@/assets/showcase/thumbnail-after.png';
import thumbnailExample1 from '@/assets/showcase/thumbnail-example-1.png';
import thumbnailExample2 from '@/assets/showcase/thumbnail-example-2.png';
import thumbnailExample3 from '@/assets/showcase/thumbnail-example-3.jpg';
import remixModel from '@/assets/showcase/remix-model.jpg';
import remixGarment from '@/assets/showcase/remix-garment.jpg';
import remixResult from '@/assets/showcase/remix-result.jpg';
import { Plus, Equal } from 'lucide-react';

export const GenerationShowcase = () => {
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const playedVideos = useRef<Set<number>>(new Set());

  useEffect(() => {
    const observers: IntersectionObserver[] = [];
    
    videoRefs.current.forEach((video, index) => {
      if (!video) return;

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
              // Pause all other videos
              videoRefs.current.forEach((v, i) => {
                if (v && i !== index && !v.paused) {
                  v.pause();
                }
              });
            } else {
              // Pause video when out of view
              if (!video.paused) {
                video.pause();
              }
            }
          });
        },
        { threshold: 0.5 }
      );

      observer.observe(video);
      observers.push(observer);

      // Handle play event to track played videos and pause others
      const handlePlay = () => {
        playedVideos.current.add(index);
        videoRefs.current.forEach((v, i) => {
          if (v && i !== index && !v.paused) {
            v.pause();
          }
        });
      };

      video.addEventListener('play', handlePlay);
    });

    return () => {
      observers.forEach((observer) => observer.disconnect());
      videoRefs.current.forEach((video) => {
        if (video) {
          video.removeEventListener('play', () => {});
        }
      });
    };
  }, []);
  return (
    <section className="w-full max-w-7xl mx-auto px-4 py-16">
      <div className="text-center mb-12">
        <h2 className="text-3xl md:text-4xl font-bold mb-4">
          See the AI Magic in Action
        </h2>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
          Transform ordinary images and videos into stunning professional content. 
          Drag the slider to compare before and after results across all aspect ratios.
        </p>
      </div>

      {/* Image Examples */}
      <div className="mb-16">
        <h3 className="text-2xl font-semibold mb-8 text-center">
          Image Generation Examples
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto mb-6">
          <div className="relative">
            <BeforeAfterSlider
              beforeSrc={before169}
              afterSrc={after169}
              aspectRatio="16:9"
              title="Landscape/YouTube Format"
            />
            <div className="absolute top-4 right-4 bg-primary text-primary-foreground px-4 py-2 rounded-full font-semibold shadow-lg">
              ₹5/pic
            </div>
          </div>
          <div className="relative">
            <BeforeAfterSlider
              beforeSrc={before43}
              afterSrc={after43}
              aspectRatio="4:3"
              title="Classic Format"
            />
            <div className="absolute top-4 right-4 bg-primary text-primary-foreground px-4 py-2 rounded-full font-semibold shadow-lg">
              ₹5/pic
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="relative">
            <BeforeAfterSlider
              beforeSrc={before916}
              afterSrc={after916}
              aspectRatio="9:16"
              title="Vertical/Story Format"
            />
            <div className="absolute top-4 right-4 bg-primary text-primary-foreground px-4 py-2 rounded-full font-semibold shadow-lg">
              ₹5/pic
            </div>
          </div>
          <div className="relative">
            <BeforeAfterSlider
              beforeSrc={before11}
              afterSrc={after11}
              aspectRatio="1:1"
              title="Square Format"
            />
            <div className="absolute top-4 right-4 bg-primary text-primary-foreground px-4 py-2 rounded-full font-semibold shadow-lg">
              ₹5/pic
            </div>
          </div>
          <div className="relative">
            <BeforeAfterSlider
              beforeSrc={before34}
              afterSrc={after34}
              aspectRatio="3:4"
              title="Portrait Format"
            />
            <div className="absolute top-4 right-4 bg-primary text-primary-foreground px-4 py-2 rounded-full font-semibold shadow-lg">
              ₹5/pic
            </div>
          </div>
        </div>
      </div>

      {/* Remix Model Product Example */}
      <div className="mb-16">
        <h3 className="text-2xl font-semibold mb-8 text-center">
          Remix Model Product - Virtual Try-On
        </h3>
        <div className="max-w-5xl mx-auto bg-card rounded-lg p-8 shadow-lg">
          <div className="flex flex-col md:flex-row items-center justify-center gap-4 md:gap-6">
            {/* Model Image */}
            <div className="flex-shrink-0">
              <div className="relative">
                <img
                  src={remixModel}
                  alt="Model"
                  className="w-48 h-64 object-cover rounded-lg shadow-md"
                />
                <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-secondary text-secondary-foreground px-3 py-1 rounded-full text-sm font-semibold">
                  Model
                </div>
              </div>
            </div>

            {/* Plus Sign */}
            <div className="flex-shrink-0">
              <Plus className="w-8 h-8 text-primary" strokeWidth={3} />
            </div>

            {/* Garment Image */}
            <div className="flex-shrink-0">
              <div className="relative">
                <img
                  src={remixGarment}
                  alt="Garment"
                  className="w-48 h-64 object-cover rounded-lg shadow-md"
                />
                <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-secondary text-secondary-foreground px-3 py-1 rounded-full text-sm font-semibold">
                  Garment
                </div>
              </div>
            </div>

            {/* Equals Sign */}
            <div className="flex-shrink-0">
              <Equal className="w-8 h-8 text-primary" strokeWidth={3} />
            </div>

            {/* Result Image */}
            <div className="flex-shrink-0">
              <div className="relative">
                <img
                  src={remixResult}
                  alt="Result"
                  className="w-48 h-64 object-cover rounded-lg shadow-md border-2 border-primary"
                />
                <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground px-3 py-1 rounded-full text-sm font-semibold">
                  Result
                </div>
                <div className="absolute top-4 right-4 bg-primary text-primary-foreground px-3 py-1 rounded-full text-sm font-semibold shadow-lg">
                  ₹25
                </div>
              </div>
            </div>
          </div>
          <p className="text-center text-muted-foreground mt-8 max-w-2xl mx-auto">
            Try your garments on different models virtually! Upload a model photo and a garment image, 
            and our AI will create realistic product photos showing how the garment looks when worn.
          </p>
        </div>
      </div>

      {/* Video Examples */}
      <div>
        <h3 className="text-2xl font-semibold mb-8 text-center">
          Video Generation Examples
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="relative rounded-lg overflow-hidden shadow-lg">
            <div className="absolute top-4 right-4 bg-primary text-primary-foreground px-4 py-2 rounded-full font-semibold shadow-lg z-10">
              ₹30/clip
            </div>
            <video
              ref={(el) => (videoRefs.current[0] = el)}
              src="/videos/sample1.mp4"
              className="w-full h-auto"
              controls
              muted
              playsInline
            />
            <div className="p-4 bg-card">
              <h4 className="font-semibold">Vertical Format (9:16)</h4>
            </div>
          </div>
          <div className="relative rounded-lg overflow-hidden shadow-lg">
            <div className="absolute top-4 right-4 bg-primary text-primary-foreground px-4 py-2 rounded-full font-semibold shadow-lg z-10">
              ₹30/clip
            </div>
            <video
              ref={(el) => (videoRefs.current[1] = el)}
              src="/videos/sample2.mp4"
              className="w-full h-auto"
              controls
              muted
              playsInline
            />
            <div className="p-4 bg-card">
              <h4 className="font-semibold">Landscape Format (16:9)</h4>
            </div>
          </div>
          <div className="relative rounded-lg overflow-hidden shadow-lg">
            <div className="absolute top-4 right-4 bg-primary text-primary-foreground px-4 py-2 rounded-full font-semibold shadow-lg z-10">
              ₹30/clip
            </div>
            <video
              ref={(el) => (videoRefs.current[2] = el)}
              src="/videos/sample3.mp4"
              className="w-full h-auto"
              controls
              muted
              playsInline
            />
            <div className="p-4 bg-card">
              <h4 className="font-semibold">Square Format (1:1)</h4>
            </div>
          </div>
        </div>
      </div>

      {/* Thumbnail Generation Examples */}
      <div className="mt-16">
        <h3 className="text-2xl font-semibold mb-8 text-center">
          Thumbnail Generation Examples
        </h3>
        <div className="max-w-5xl mx-auto relative">
          <BeforeAfterSlider
            beforeSrc={thumbnailBefore}
            afterSrc={thumbnailAfter}
            aspectRatio="16:9"
            title="Professional Thumbnail Creation"
          />
          <div className="absolute top-4 right-4 bg-primary text-primary-foreground px-4 py-2 rounded-full font-semibold shadow-lg z-10">
            ₹5/pic
          </div>
        </div>
      </div>

      {/* Few More Thumbnails */}
      <div className="mt-16">
        <h3 className="text-2xl font-semibold mb-8 text-center">
          Few More Thumbnails
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="relative rounded-lg overflow-hidden shadow-lg">
            <div className="absolute top-4 right-4 bg-primary text-primary-foreground px-4 py-2 rounded-full font-semibold shadow-lg z-10">
              ₹5/pic
            </div>
            <img
              src={thumbnailExample1}
              alt="Thumbnail Example 1"
              className="w-full h-auto"
            />
          </div>
          <div className="relative rounded-lg overflow-hidden shadow-lg">
            <div className="absolute top-4 right-4 bg-primary text-primary-foreground px-4 py-2 rounded-full font-semibold shadow-lg z-10">
              ₹5/pic
            </div>
            <img
              src={thumbnailExample2}
              alt="Thumbnail Example 2"
              className="w-full h-auto"
            />
          </div>
          <div className="relative rounded-lg overflow-hidden shadow-lg">
            <div className="absolute top-4 right-4 bg-primary text-primary-foreground px-4 py-2 rounded-full font-semibold shadow-lg z-10">
              ₹5/pic
            </div>
            <img
              src={thumbnailExample3}
              alt="Thumbnail Example 3"
              className="w-full h-auto"
            />
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="text-center mt-16 p-8 bg-primary/5 rounded-lg">
        <h3 className="text-2xl font-semibold mb-4">
          Ready to Transform Your Content?
        </h3>
        <p className="text-muted-foreground mb-6 max-w-2xl mx-auto">
          Start creating professional-quality images and videos with AI in minutes. 
          No design skills required!
        </p>
      </div>
    </section>
  );
};
