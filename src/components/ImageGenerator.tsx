import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Image, Upload, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { ImageGenerationModal } from "./ImageGenerationModal";

type Mode = "text-to-image" | "image-to-image" | "remix-model-product";
type Section = "image-generation" | "youtube-thumbnail";
type AspectRatio = "1:1" | "16:9" | "9:16" | "3:4" | "4:3";

export const ImageGenerator = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [activeSection, setActiveSection] = useState<Section>("image-generation");
  const [mode, setMode] = useState<Mode>("text-to-image");
  const [prompt, setPrompt] = useState("");
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>("");
  const [modelImage, setModelImage] = useState<File | null>(null);
  const [modelImagePreview, setModelImagePreview] = useState<string>("");
  const [garmentImage, setGarmentImage] = useState<File | null>(null);
  const [garmentImagePreview, setGarmentImagePreview] = useState<string>("");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("1:1");
  const [isGenerating, setIsGenerating] = useState(false);
  const [userBalance, setUserBalance] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [currentGenerationId, setCurrentGenerationId] = useState<string | null>(null);

  const COST_PER_IMAGE = 5; // ₹5 per image generation
  const COST_REMIX_MODE = 25; // ₹25 for remix model product

  // Fetch user balance
  const fetchUserBalance = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from("profiles")
      .select("credits")
      .eq("user_id", user.id)
      .single();

    if (error) {
      console.error("Error fetching balance:", error);
      return;
    }

    setUserBalance(data?.credits || 0);
  };

  useEffect(() => {
    fetchUserBalance();
  }, [user]);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleModelImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setModelImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setModelImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGarmentImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setGarmentImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setGarmentImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGenerate = async () => {
    if (!user) {
      toast({
        title: "Authentication Required",
        description: "Please sign in to generate images",
        variant: "destructive",
      });
      return;
    }

    if (!prompt.trim()) {
      toast({
        title: "Prompt Required",
        description: "Please enter a prompt for image generation",
        variant: "destructive",
      });
      return;
    }

    if (mode === "image-to-image" && !selectedImage) {
      toast({
        title: "Image Required",
        description: "Please upload an image for image-to-image generation",
        variant: "destructive",
      });
      return;
    }

    if (mode === "remix-model-product" && (!modelImage || !garmentImage)) {
      toast({
        title: "Images Required",
        description: "Please upload both model and garment images",
        variant: "destructive",
      });
      return;
    }

    const costForGeneration = mode === "remix-model-product" ? COST_REMIX_MODE : COST_PER_IMAGE;
    
    if (userBalance < costForGeneration) {
      toast({
        title: "Insufficient Balance",
        description: `You need at least ₹${costForGeneration} to generate an image`,
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);

    try {
      const costForGeneration = mode === "remix-model-product" ? COST_REMIX_MODE : COST_PER_IMAGE;
      
      // Deduct balance
      const { error: deductError } = await supabase.rpc("update_user_credits", {
        p_user_id: user.id,
        p_amount: costForGeneration,
        p_type: "deduction",
        p_description: `Image generation - ${activeSection === "youtube-thumbnail" ? "YouTube Thumbnail" : "Image"} (${mode})`,
      });

      if (deductError) throw deductError;

      // Upload image if in image-to-image mode
      let uploadedImageUrl = null;
      if (mode === "image-to-image" && selectedImage) {
        const fileExt = selectedImage.name.split('.').pop();
        const fileName = `${user.id}/${user.id}-${Date.now()}.${fileExt}`;
        
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('ugc-video-inputs')
          .upload(fileName, selectedImage);

        if (uploadError) {
          console.error('Upload error:', uploadError);
          throw uploadError;
        }

        const { data: { publicUrl } } = supabase.storage
          .from('ugc-video-inputs')
          .getPublicUrl(uploadData.path);
        
        uploadedImageUrl = publicUrl;
        console.log('✅ Image uploaded:', uploadedImageUrl);
      }

      // Upload model and garment images for remix mode
      let modelImageUrl = null;
      let garmentImageUrl = null;
      if (mode === "remix-model-product" && modelImage && garmentImage) {
        // Upload model image
        const modelExt = modelImage.name.split('.').pop();
        const modelFileName = `${user.id}/model-${Date.now()}.${modelExt}`;
        
        const { data: modelUploadData, error: modelUploadError } = await supabase.storage
          .from('ugc-video-inputs')
          .upload(modelFileName, modelImage);

        if (modelUploadError) {
          console.error('Model upload error:', modelUploadError);
          throw modelUploadError;
        }

        const { data: { publicUrl: modelPublicUrl } } = supabase.storage
          .from('ugc-video-inputs')
          .getPublicUrl(modelUploadData.path);
        
        modelImageUrl = modelPublicUrl;
        console.log('✅ Model image uploaded:', modelImageUrl);

        // Upload garment image
        const garmentExt = garmentImage.name.split('.').pop();
        const garmentFileName = `${user.id}/garment-${Date.now()}.${garmentExt}`;
        
        const { data: garmentUploadData, error: garmentUploadError } = await supabase.storage
          .from('ugc-video-inputs')
          .upload(garmentFileName, garmentImage);

        if (garmentUploadError) {
          console.error('Garment upload error:', garmentUploadError);
          throw garmentUploadError;
        }

        const { data: { publicUrl: garmentPublicUrl } } = supabase.storage
          .from('ugc-video-inputs')
          .getPublicUrl(garmentUploadData.path);
        
        garmentImageUrl = garmentPublicUrl;
        console.log('✅ Garment image uploaded:', garmentImageUrl);
      }

      // Create image generation record
      const { data: generation, error: generationError } = await supabase
        .from('image_generations')
        .insert({
          user_id: user.id,
          prompt,
          mode,
          generation_type: activeSection === "youtube-thumbnail" ? "thumbnail" : "image",
          aspect_ratio: aspectRatio,
          input_image_url: uploadedImageUrl,
          status: 'pending'
        })
        .select()
        .single();

      if (generationError) throw generationError;

      console.log('✅ Image generation record created:', generation.id);

      // Process referral commission
      try {
        const costForGeneration = mode === "remix-model-product" ? COST_REMIX_MODE : COST_PER_IMAGE;
        await supabase.functions.invoke('process-referral-commission', {
          body: {
            userId: user.id,
            generationId: generation.id,
            amount: costForGeneration,
            generationType: 'image'
          }
        });
      } catch (commissionError) {
        console.error('Error processing commission:', commissionError);
        // Don't fail the generation if commission processing fails
      }

      // Call appropriate edge function based on mode
      if (mode === "remix-model-product") {
        const { data: functionData, error: functionError } = await supabase.functions.invoke(
          'pixazo-virtual-tryon',
          {
            body: {
              generationId: generation.id,
              modelImageUrl,
              garmentImageUrl,
              garmentDescription: prompt,
              userId: user.id
            }
          }
        );

        if (functionError) throw functionError;
        console.log('✅ Virtual try-on started:', functionData);
      } else {
        const { data: functionData, error: functionError } = await supabase.functions.invoke(
          'kie-ai-image-generation',
          {
            body: {
              generationId: generation.id,
              mode,
              generationType: activeSection === "youtube-thumbnail" ? "thumbnail" : "image",
              prompt,
              imageUrl: uploadedImageUrl,
              aspectRatio,
              userId: user.id
            }
          }
        );

        if (functionError) throw functionError;
        console.log('✅ Image generation started:', functionData);
      }

      // Show modal
      setCurrentGenerationId(generation.id);
      setShowModal(true);

      // Clear form
      setPrompt("");
      setSelectedImage(null);
      setImagePreview("");
      setModelImage(null);
      setModelImagePreview("");
      setGarmentImage(null);
      setGarmentImagePreview("");
    } catch (error) {
      console.error("Error generating image:", error);
      
      const costForGeneration = mode === "remix-model-product" ? COST_REMIX_MODE : COST_PER_IMAGE;
      
      // Refund on error
      await supabase.rpc("update_user_credits", {
        p_user_id: user.id,
        p_amount: costForGeneration,
        p_type: "purchase",
        p_description: "Refund for failed image generation",
      });
      
      toast({
        title: "Generation Failed",
        description: "Failed to generate image. Your balance has been refunded.",
        variant: "destructive",
      });
      
      fetchUserBalance();
    } finally {
      setIsGenerating(false);
    }
  };

  const handleModalClose = () => {
    setShowModal(false);
    setCurrentGenerationId(null);
    fetchUserBalance();
  };

  const handleGenerationComplete = () => {
    console.log('✅ Image generation completed');
    fetchUserBalance();
  };

  const handleGenerationFailed = async () => {
    console.log('❌ Image generation failed, refunding balance');
    
    if (!user) return;
    
    const costForGeneration = mode === "remix-model-product" ? COST_REMIX_MODE : COST_PER_IMAGE;
    
    try {
      await supabase.rpc("update_user_credits", {
        p_user_id: user.id,
        p_amount: costForGeneration,
        p_type: "purchase",
        p_description: "Refund for failed image generation",
      });
      
      fetchUserBalance();
    } catch (error) {
      console.error('Error refunding balance:', error);
    }
  };

  const renderModeButtons = () => (
    <div className="mb-4">
      <span className="app-section-header">Mode</span>
      <div className="flex gap-2">
        <button
          onClick={() => setMode("text-to-image")}
          className={mode === "text-to-image" ? 'app-option-active' : 'app-option-inactive'}
        >
          Text (₹5)
        </button>
        <button
          onClick={() => setMode("image-to-image")}
          className={mode === "image-to-image" ? 'app-option-active' : 'app-option-inactive'}
        >
          Image (₹5)
        </button>
        <button
          onClick={() => setMode("remix-model-product")}
          className={mode === "remix-model-product" ? 'app-option-active' : 'app-option-inactive'}
        >
          Remix (₹25)
        </button>
      </div>
    </div>
  );

  const renderAspectRatioSelector = () => {
    if (activeSection === "youtube-thumbnail") return null;

    const ratios: AspectRatio[] = ["1:1", "16:9", "9:16", "3:4", "4:3"];

    return (
      <div className="mb-4">
        <span className="app-section-header">Aspect Ratio</span>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {ratios.map((ratio) => (
            <button
              key={ratio}
              onClick={() => setAspectRatio(ratio)}
              className={aspectRatio === ratio ? 'app-option-active min-w-[60px]' : 'app-option-inactive min-w-[60px]'}
            >
              {ratio}
            </button>
          ))}
        </div>
      </div>
    );
  };

  const renderGenerationForm = () => (
    <div className="space-y-4">
      {renderModeButtons()}
      {renderAspectRatioSelector()}

      {mode === "image-to-image" && (
        <div>
          <span className="app-section-header">Upload Image</span>
          <div className="app-upload">
            <input type="file" accept="image/*" onChange={handleImageSelect} className="hidden" id="image-upload" />
            <label htmlFor="image-upload" className="cursor-pointer">
              {imagePreview ? (
                <img src={imagePreview} alt="Preview" className="max-h-32 mx-auto rounded-xl" />
              ) : (
                <div className="flex flex-col items-center">
                  <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-2">
                    <Upload className="h-6 w-6 text-primary" />
                  </div>
                  <p className="text-sm text-muted-foreground">Tap to upload</p>
                </div>
              )}
            </label>
          </div>
        </div>
      )}

      {mode === "remix-model-product" && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="app-section-header">Model</span>
            <div className="app-upload h-32">
              <input type="file" accept="image/*" onChange={handleModelImageSelect} className="hidden" id="model-image-upload" />
              <label htmlFor="model-image-upload" className="cursor-pointer flex flex-col items-center justify-center h-full">
                {modelImagePreview ? (
                  <img src={modelImagePreview} alt="Model" className="max-h-24 rounded-lg" />
                ) : (
                  <>
                    <Upload className="h-6 w-6 text-primary mb-1" />
                    <p className="text-xs text-muted-foreground">Model photo</p>
                  </>
                )}
              </label>
            </div>
          </div>
          <div>
            <span className="app-section-header">Garment</span>
            <div className="app-upload h-32">
              <input type="file" accept="image/*" onChange={handleGarmentImageSelect} className="hidden" id="garment-image-upload" />
              <label htmlFor="garment-image-upload" className="cursor-pointer flex flex-col items-center justify-center h-full">
                {garmentImagePreview ? (
                  <img src={garmentImagePreview} alt="Garment" className="max-h-24 rounded-lg" />
                ) : (
                  <>
                    <Upload className="h-6 w-6 text-primary mb-1" />
                    <p className="text-xs text-muted-foreground">Garment</p>
                  </>
                )}
              </label>
            </div>
          </div>
        </div>
      )}

      <div>
        <span className="app-section-header">
          {mode === "remix-model-product" ? "Description (Optional)" : "Prompt"}
        </span>
        <Textarea
          placeholder={
            mode === "remix-model-product" 
              ? "Describe the garment..."
              : `Describe the ${activeSection === "youtube-thumbnail" ? "thumbnail" : "image"}...`
          }
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={3}
          className="rounded-xl"
        />
      </div>

      <Button
        onClick={handleGenerate}
        disabled={isGenerating || userBalance < (mode === "remix-model-product" ? COST_REMIX_MODE : COST_PER_IMAGE)}
        className="app-button-primary"
      >
        {isGenerating ? "Generating..." : `Generate (₹${mode === "remix-model-product" ? COST_REMIX_MODE : COST_PER_IMAGE})`}
      </Button>

      {userBalance < (mode === "remix-model-product" ? COST_REMIX_MODE : COST_PER_IMAGE) && (
        <p className="text-sm text-destructive text-center">
          Insufficient balance.
        </p>
      )}
    </div>
  );

  return (
    <>
      <div className="space-y-4">
        {/* Section Toggle */}
        <div className="flex gap-2">
          <button
            onClick={() => { setActiveSection("image-generation"); setAspectRatio("1:1"); }}
            className={activeSection === "image-generation" ? 'app-option-active' : 'app-option-inactive'}
          >
            Image
          </button>
          <button
            onClick={() => { setActiveSection("youtube-thumbnail"); setAspectRatio("16:9"); }}
            className={activeSection === "youtube-thumbnail" ? 'app-option-active' : 'app-option-inactive'}
          >
            Thumbnail
          </button>
        </div>

        {/* Disclaimer */}
        <div className="bg-destructive/10 border border-destructive/20 rounded-xl overflow-hidden">
          <div className="animate-marquee whitespace-nowrap py-2">
            <span className="text-destructive font-medium text-xs mx-4">
              ⚠️ Adult content generation is prohibited. User is responsible for generated content. ⚠️
            </span>
            <span className="text-destructive font-medium text-xs mx-4">
              ⚠️ Adult content generation is prohibited. User is responsible for generated content. ⚠️
            </span>
          </div>
        </div>

        {/* Form Card */}
        <div className="app-card">
          {renderGenerationForm()}
        </div>
      </div>

      <ImageGenerationModal
        isOpen={showModal}
        onClose={handleModalClose}
        generationId={currentGenerationId}
        userId={user?.id || ''}
        onComplete={handleGenerationComplete}
        onFailed={handleGenerationFailed}
      />
    </>
  );
};
