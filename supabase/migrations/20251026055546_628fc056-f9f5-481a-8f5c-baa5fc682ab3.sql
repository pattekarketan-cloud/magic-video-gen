-- Add error_message column to image_generations table
ALTER TABLE public.image_generations 
ADD COLUMN IF NOT EXISTS error_message TEXT;