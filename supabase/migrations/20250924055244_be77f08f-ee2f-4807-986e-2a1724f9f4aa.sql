-- Update all pending video generations to completed status
UPDATE public.video_generations 
SET status = 'completed', updated_at = now() 
WHERE status = 'pending';