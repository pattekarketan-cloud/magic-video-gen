import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

interface SocialPostDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPost: (data: { title: string; description: string; tags: string[] }) => Promise<void>;
  defaultCaption?: string;
}

export const SocialPostDialog = ({ open, onOpenChange, onPost, defaultCaption }: SocialPostDialogProps) => {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState(defaultCaption || "");
  const [tags, setTags] = useState("");
  const [posting, setPosting] = useState(false);

  const handlePost = async () => {
    if (!title.trim()) {
      return;
    }

    setPosting(true);
    try {
      const tagArray = tags
        .split(",")
        .map(tag => tag.trim())
        .filter(tag => tag.length > 0);

      await onPost({
        title: title.trim(),
        description: description.trim(),
        tags: tagArray,
      });

      // Reset form
      setTitle("");
      setDescription("");
      setTags("");
      onOpenChange(false);
    } catch (error) {
      console.error("Error posting:", error);
    } finally {
      setPosting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[525px]">
        <DialogHeader>
          <DialogTitle>Post to Social Media</DialogTitle>
          <DialogDescription>
            Add details for your video post. These will be used when posting to YouTube and other platforms.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              placeholder="Enter video title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={100}
            />
            <p className="text-xs text-muted-foreground">
              {title.length}/100 characters
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="Enter video description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              maxLength={5000}
            />
            <p className="text-xs text-muted-foreground">
              {description.length}/5000 characters
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="tags">Tags</Label>
            <Input
              id="tags"
              placeholder="Enter tags separated by commas (e.g., gaming, tutorial, fun)"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Separate multiple tags with commas
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={posting}
          >
            Cancel
          </Button>
          <Button
            onClick={handlePost}
            disabled={!title.trim() || posting}
          >
            {posting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Posting...
              </>
            ) : (
              "Post Now"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
