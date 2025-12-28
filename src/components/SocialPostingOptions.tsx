import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";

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
      <div className="p-4 bg-secondary/50 rounded-2xl border border-border/30">
        <p className="text-sm text-muted-foreground">
          Connect your social media accounts in the dashboard to enable automatic posting.
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 bg-secondary/50 rounded-2xl border border-border/30">
      <h3 className="font-semibold mb-4 text-foreground">Social Media Posting</h3>
      <RadioGroup value={value} onValueChange={onChange} className="space-y-3">
        <label 
          htmlFor="immediate" 
          className={`flex items-start gap-3 p-3 rounded-xl cursor-pointer transition-all ${
            value === 'immediate' 
              ? 'bg-primary/10 border border-primary/50' 
              : 'bg-background/50 border border-border/30 hover:border-border/50'
          }`}
        >
          <RadioGroupItem value="immediate" id="immediate" className="mt-0.5" />
          <span className="text-sm text-foreground leading-snug">
            Post immediately after generation (Title,Description,Tags & Caption Auto Generated)
          </span>
        </label>
        <label 
          htmlFor="dashboard" 
          className={`flex items-start gap-3 p-3 rounded-xl cursor-pointer transition-all ${
            value === 'dashboard' 
              ? 'bg-primary/10 border border-primary/50' 
              : 'bg-background/50 border border-border/30 hover:border-border/50'
          }`}
        >
          <RadioGroupItem value="dashboard" id="dashboard" className="mt-0.5" />
          <span className="text-sm text-foreground leading-snug">
            Review in dashboard before posting (Title,Description,Tags & Caption Manually Add)
          </span>
        </label>
        <label 
          htmlFor="none" 
          className={`flex items-start gap-3 p-3 rounded-xl cursor-pointer transition-all ${
            value === 'none' 
              ? 'bg-primary/10 border border-primary/50' 
              : 'bg-background/50 border border-border/30 hover:border-border/50'
          }`}
        >
          <RadioGroupItem value="none" id="none" className="mt-0.5" />
          <span className="text-sm text-foreground">Don't post to social media</span>
        </label>
      </RadioGroup>
    </div>
  );
};
