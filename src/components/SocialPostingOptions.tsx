import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";

interface SocialPostingOptionsProps {
  value: "immediate" | "dashboard" | "none";
  onChange: (value: "immediate" | "dashboard" | "none") => void;
  hasConnectedAccounts: boolean;
}

export const SocialPostingOptions = ({
  value,
  onChange,
  hasConnectedAccounts,
}: SocialPostingOptionsProps) => {
  if (!hasConnectedAccounts) {
    return (
      <Card className="p-4 bg-muted">
        <p className="text-sm text-muted-foreground">
          Connect your social media accounts in the dashboard to enable automatic posting.
        </p>
      </Card>
    );
  }

  return (
    <Card className="p-4">
      <h3 className="font-semibold mb-4">Social Media Posting</h3>
      <RadioGroup value={value} onValueChange={onChange}>
        <div className="flex items-center space-x-2 mb-3">
          <RadioGroupItem value="immediate" id="immediate" />
          <Label htmlFor="immediate" className="cursor-pointer">
            Post immediately after generation (Title,Description,Tags & Caption Auto Generated)
          </Label>
        </div>
        <div className="flex items-center space-x-2 mb-3">
          <RadioGroupItem value="dashboard" id="dashboard" />
          <Label htmlFor="dashboard" className="cursor-pointer">
            Review in dashboard before posting (Title,Description,Tags & Caption Manually Add)
          </Label>
        </div>
        <div className="flex items-center space-x-2">
          <RadioGroupItem value="none" id="none" />
          <Label htmlFor="none" className="cursor-pointer">
            Don't post to social media
          </Label>
        </div>
      </RadioGroup>
    </Card>
  );
};
