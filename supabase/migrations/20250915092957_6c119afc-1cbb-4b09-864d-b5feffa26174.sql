-- Add column for generated image URL from n8n
ALTER TABLE public.video_generations 
ADD COLUMN generated_image_url TEXT;