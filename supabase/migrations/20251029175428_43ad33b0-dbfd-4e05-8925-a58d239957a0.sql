-- Create table for storing social media connections
CREATE TABLE IF NOT EXISTS public.social_media_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('facebook', 'instagram', 'youtube')),
  access_token TEXT NOT NULL,
  refresh_token TEXT,
  token_expires_at TIMESTAMP WITH TIME ZONE,
  platform_user_id TEXT NOT NULL,
  platform_username TEXT,
  connected_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(user_id, platform)
);

-- Enable RLS
ALTER TABLE public.social_media_connections ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own social connections"
  ON public.social_media_connections
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own social connections"
  ON public.social_media_connections
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own social connections"
  ON public.social_media_connections
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own social connections"
  ON public.social_media_connections
  FOR DELETE
  USING (auth.uid() = user_id);

-- Add social media posting preferences to video_generations table
ALTER TABLE public.video_generations 
ADD COLUMN IF NOT EXISTS post_to_social BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS post_immediately BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS posted_to_platforms JSONB DEFAULT '[]'::jsonb;

-- Create trigger for updated_at
CREATE OR REPLACE FUNCTION update_social_connections_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_social_connections_updated_at
  BEFORE UPDATE ON public.social_media_connections
  FOR EACH ROW
  EXECUTE FUNCTION update_social_connections_updated_at();