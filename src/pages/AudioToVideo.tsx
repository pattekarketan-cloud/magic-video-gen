import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { AuthDialog } from "@/components/AuthDialog";
import { MobileAppLayout } from "@/components/MobileAppLayout";
import { toast } from "sonner";
import { Upload } from "lucide-react";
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
    <>
      <MobileAppLayout activeTab="audio" onTabChange={(tab) => {
        if (tab === 'video') navigate('/');
        else if (tab === 'image') navigate('/');
        else if (tab === 'link') navigate('/link-to-video');
        else if (tab === 'dashboard') navigate('/');
        else if (tab === 'credits') navigate('/');
      }}>
        <div className="px-4 py-4">
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-foreground">Audio to Video</h2>
            <p className="text-sm text-muted-foreground">Select an avatar for your video</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {defaultAvatars.map((avatar) => (
              <div 
                key={avatar.id}
                className="app-card p-2 cursor-pointer hover:border-primary/50 transition-all active:scale-[0.98]"
                onClick={() => handleAvatarSelect(avatar.src)}
              >
                <div className="aspect-[3/4] rounded-xl overflow-hidden">
                  <img
                    src={avatar.src}
                    alt={avatar.name}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            ))}

            {/* Custom Upload */}
            <div className="app-card p-2">
              <div className="aspect-[3/4] flex flex-col items-center justify-center">
                {customAvatarPreview ? (
                  <div className="w-full h-full flex flex-col">
                    <div className="flex-1 rounded-xl overflow-hidden mb-2">
                      <img
                        src={customAvatarPreview}
                        alt="Custom avatar"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <Button 
                      onClick={handleCustomAvatarSelect}
                      className="w-full h-10 rounded-xl text-sm"
                      size="sm"
                    >
                      Use This
                    </Button>
                  </div>
                ) : (
                  <Label htmlFor="custom-avatar" className="w-full h-full flex flex-col items-center justify-center cursor-pointer">
                    <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-2">
                      <Upload className="h-6 w-6 text-primary" />
                    </div>
                    <p className="text-sm font-medium text-center">Upload Custom</p>
                    <p className="text-xs text-muted-foreground text-center">Your own avatar</p>
                    <Input
                      id="custom-avatar"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleCustomAvatarUpload}
                    />
                  </Label>
                )}
              </div>
            </div>
          </div>
        </div>
      </MobileAppLayout>
      <AuthDialog open={showAuthDialog} onOpenChange={setShowAuthDialog} />
    </>
  );
}