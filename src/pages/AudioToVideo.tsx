import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { AuthDialog } from "@/components/AuthDialog";
import { toast } from "sonner";
import avatar1 from "@/assets/avatars/avatar-1.png";
import avatar2 from "@/assets/avatars/avatar-2.png";
import avatar3 from "@/assets/avatars/avatar-3.png";
import avatar4 from "@/assets/avatars/avatar-4.png";
import avatar5 from "@/assets/avatars/avatar-5.png";

const defaultAvatars = [
  { id: 1, src: avatar1, name: "Avatar 1" },
  { id: 2, src: avatar2, name: "Avatar 2" },
  { id: 3, src: avatar3, name: "Avatar 3" },
  { id: 4, src: avatar4, name: "Avatar 4" },
  { id: 5, src: avatar5, name: "Avatar 5" },
];

export default function AudioToVideo() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [showAuthDialog, setShowAuthDialog] = useState(false);
  const [customAvatar, setCustomAvatar] = useState<File | null>(null);
  const [customAvatarPreview, setCustomAvatarPreview] = useState<string | null>(null);

  const handleAvatarSelect = (avatarSrc: string) => {
    if (!user) {
      setShowAuthDialog(true);
      return;
    }
    navigate("/audio-to-video/generate", { state: { avatarSrc } });
  };

  const handleCustomAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file");
      return;
    }

    setCustomAvatar(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setCustomAvatarPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleCustomAvatarSelect = () => {
    if (!user) {
      setShowAuthDialog(true);
      return;
    }
    if (!customAvatarPreview) {
      toast.error("Please upload an avatar first");
      return;
    }
    navigate("/audio-to-video/generate", { 
      state: { avatarSrc: customAvatarPreview } 
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="text-center space-y-4">
            <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">
              Audio to Video Generation
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Select an avatar or upload your own to bring your audio to life with AI-powered video generation
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {defaultAvatars.map((avatar) => (
              <Card 
                key={avatar.id}
                className="overflow-hidden group cursor-pointer hover:shadow-xl transition-all duration-300 border-2 hover:border-primary"
                onClick={() => handleAvatarSelect(avatar.src)}
              >
                <div className="aspect-[3/4] relative overflow-hidden">
                  <img
                    src={avatar.src}
                    alt={avatar.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-center pb-4">
                    <Button variant="secondary" size="sm">
                      Select Avatar
                    </Button>
                  </div>
                </div>
              </Card>
            ))}

            <Card className="overflow-hidden border-2 border-dashed border-muted-foreground/25 hover:border-primary transition-colors">
              <div className="aspect-[3/4] flex flex-col items-center justify-center p-6 space-y-4">
                {customAvatarPreview ? (
                  <>
                    <div className="w-full h-full relative">
                      <img
                        src={customAvatarPreview}
                        alt="Custom avatar"
                        className="w-full h-full object-cover rounded-lg"
                      />
                    </div>
                    <Button 
                      onClick={handleCustomAvatarSelect}
                      className="w-full"
                    >
                      Use This Avatar
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="text-center space-y-2">
                      <div className="text-4xl">📷</div>
                      <h3 className="font-semibold">Upload Custom Avatar</h3>
                      <p className="text-sm text-muted-foreground">
                        Use your own image
                      </p>
                    </div>
                    <Label htmlFor="custom-avatar" className="w-full">
                      <Button variant="outline" className="w-full" asChild>
                        <span>Choose File</span>
                      </Button>
                      <Input
                        id="custom-avatar"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleCustomAvatarUpload}
                      />
                    </Label>
                  </>
                )}
              </div>
            </Card>
          </div>
        </div>
      </main>

      <Footer />
      <AuthDialog open={showAuthDialog} onOpenChange={setShowAuthDialog} />
    </div>
  );
}