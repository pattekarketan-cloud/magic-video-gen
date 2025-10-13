-- Create image_generations table
CREATE TABLE IF NOT EXISTS public.image_generations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  prompt TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('text-to-image', 'image-to-image')),
  generation_type TEXT NOT NULL CHECK (generation_type IN ('image', 'thumbnail')),
  aspect_ratio TEXT NOT NULL,
  input_image_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  image_url TEXT,
  webhook_response JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.image_generations ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own image generations"
  ON public.image_generations
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own image generations"
  ON public.image_generations
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own image generations"
  ON public.image_generations
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Create trigger for updated_at
CREATE TRIGGER update_image_generations_updated_at
  BEFORE UPDATE ON public.image_generations
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for faster queries
CREATE INDEX idx_image_generations_user_id ON public.image_generations(user_id);
CREATE INDEX idx_image_generations_status ON public.image_generations(status);