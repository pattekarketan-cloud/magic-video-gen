-- Update the mode check constraint to include remix-model-product
ALTER TABLE public.image_generations 
DROP CONSTRAINT IF EXISTS image_generations_mode_check;

ALTER TABLE public.image_generations
ADD CONSTRAINT image_generations_mode_check 
CHECK (mode IN ('text-to-image', 'image-to-image', 'remix-model-product'));