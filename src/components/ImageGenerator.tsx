import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Image, Upload, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

type Mode = "text-to-image" | "image-to-image";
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
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("1:1");
  const [isGenerating, setIsGenerating] = useState(false);
  const [userBalance, setUserBalance] = useState(0);

  const COST_PER_IMAGE = 5; // ₹5 per image generation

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

  useState(() => {
    fetchUserBalance();
  });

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

    if (userBalance < COST_PER_IMAGE) {
      toast({
        title: "Insufficient Balance",
        description: `You need at least ₹${COST_PER_IMAGE} to generate an image`,
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);

    try {
      // Deduct balance
      const { error: deductError } = await supabase.rpc("update_user_credits", {
        p_user_id: user.id,
        p_amount: COST_PER_IMAGE,
        p_type: "deduction",
        p_description: `Image generation - ${activeSection === "youtube-thumbnail" ? "YouTube Thumbnail" : "Image"} (${mode})`,
      });

      if (deductError) throw deductError;

      // TODO: Implement actual image generation API call here
      toast({
        title: "Image Generation Started",
        description: "Your image is being generated...",
      });

      fetchUserBalance();
      setPrompt("");
      setSelectedImage(null);
      setImagePreview("");
    } catch (error) {
      console.error("Error generating image:", error);
      toast({
        title: "Generation Failed",
        description: "Failed to generate image. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const renderModeButtons = () => (
    <div className="flex gap-4 mb-6">
      <Button
        variant={mode === "text-to-image" ? "default" : "outline"}
        onClick={() => setMode("text-to-image")}
        className="flex-1"
      >
        <Sparkles className="mr-2 h-4 w-4" />
        Text to Image (₹5)
      </Button>
      <Button
        variant={mode === "image-to-image" ? "default" : "outline"}
        onClick={() => setMode("image-to-image")}
        className="flex-1"
      >
        <Image className="mr-2 h-4 w-4" />
        Image to Image (₹5)
      </Button>
    </div>
  );

  const renderAspectRatioSelector = () => {
    if (activeSection === "youtube-thumbnail") return null;

    const ratios: AspectRatio[] = ["1:1", "16:9", "9:16", "3:4", "4:3"];

    return (
      <div className="mb-6">
        <label className="block text-sm font-medium mb-2">Aspect Ratio</label>
        <div className="flex gap-2 flex-wrap">
          {ratios.map((ratio) => (
            <Button
              key={ratio}
              variant={aspectRatio === ratio ? "default" : "outline"}
              onClick={() => setAspectRatio(ratio)}
              size="sm"
            >
              {ratio}
            </Button>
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
        <div className="mb-4">
          <label className="block text-sm font-medium mb-2">Upload Image</label>
          <div className="border-2 border-dashed border-muted rounded-lg p-6 text-center">
            <input
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className="hidden"
              id="image-upload"
            />
            <label htmlFor="image-upload" className="cursor-pointer">
              {imagePreview ? (
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="max-h-48 mx-auto rounded-lg"
                />
              ) : (
                <div className="flex flex-col items-center">
                  <Upload className="h-12 w-12 text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">
                    Click to upload an image
                  </p>
                </div>
              )}
            </label>
          </div>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium mb-2">Prompt</label>
        <Textarea
          placeholder={`Describe the ${activeSection === "youtube-thumbnail" ? "YouTube thumbnail" : "image"} you want to generate...`}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={4}
          className="resize-none"
        />
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Available Balance: ₹{userBalance}
        </p>
        <Button
          onClick={handleGenerate}
          disabled={isGenerating || userBalance < COST_PER_IMAGE}
          size="lg"
        >
          {isGenerating ? "Generating..." : `Generate (₹${COST_PER_IMAGE})`}
        </Button>
      </div>

      {userBalance < COST_PER_IMAGE && (
        <p className="text-sm text-destructive text-center">
          Insufficient balance. You need at least ₹{COST_PER_IMAGE} to generate an image.
        </p>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex gap-4 mb-6">
        <Button
          variant={activeSection === "image-generation" ? "default" : "outline"}
          onClick={() => {
            setActiveSection("image-generation");
            setAspectRatio("1:1");
          }}
          className="flex-1"
        >
          <Image className="mr-2 h-4 w-4" />
          Image Generation
        </Button>
        <Button
          variant={activeSection === "youtube-thumbnail" ? "default" : "outline"}
          onClick={() => {
            setActiveSection("youtube-thumbnail");
            setAspectRatio("16:9");
          }}
          className="flex-1"
        >
          <Sparkles className="mr-2 h-4 w-4" />
          Generate YouTube Thumbnail
        </Button>
      </div>

      <Card className="p-6">
        <h3 className="text-xl font-semibold mb-4">
          {activeSection === "youtube-thumbnail"
            ? "YouTube Thumbnail Generation (16:9)"
            : "Image Generation"}
        </h3>
        {renderGenerationForm()}
      </Card>
    </div>
  );
};
