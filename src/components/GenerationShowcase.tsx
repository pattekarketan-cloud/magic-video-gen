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
import videoBefore1 from '@/assets/showcase/video-before-1.jpg';
import videoBefore2 from '@/assets/showcase/video-before-2.jpg';
import videoBefore3 from '@/assets/showcase/video-before-3.jpg';

export const GenerationShowcase = () => {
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <BeforeAfterSlider
            beforeSrc={before11}
            afterSrc={after11}
            aspectRatio="1:1"
            title="Square Format"
          />
          <BeforeAfterSlider
            beforeSrc={before916}
            afterSrc={after916}
            aspectRatio="9:16"
            title="Vertical/Story Format"
          />
          <BeforeAfterSlider
            beforeSrc={before34}
            afterSrc={after34}
            aspectRatio="3:4"
            title="Portrait Format"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6 max-w-4xl mx-auto">
          <BeforeAfterSlider
            beforeSrc={before169}
            afterSrc={after169}
            aspectRatio="16:9"
            title="Landscape/YouTube Format"
          />
          <BeforeAfterSlider
            beforeSrc={before43}
            afterSrc={after43}
            aspectRatio="4:3"
            title="Classic Format"
          />
        </div>
      </div>

      {/* Video Examples */}
      <div>
        <h3 className="text-2xl font-semibold mb-8 text-center">
          Video Generation Examples
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <BeforeAfterSlider
            beforeSrc={videoBefore1}
            afterSrc="/videos/sample1.mp4"
            beforeIsVideo={false}
            afterIsVideo={true}
            aspectRatio="9:16"
            title="Video - Vertical Format"
          />
          <BeforeAfterSlider
            beforeSrc={videoBefore2}
            afterSrc="/videos/sample2.mp4"
            beforeIsVideo={false}
            afterIsVideo={true}
            aspectRatio="16:9"
            title="Video - Landscape Format"
          />
          <BeforeAfterSlider
            beforeSrc={videoBefore3}
            afterSrc="/videos/sample3.mp4"
            beforeIsVideo={false}
            afterIsVideo={true}
            aspectRatio="1:1"
            title="Video - Square Format"
          />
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
