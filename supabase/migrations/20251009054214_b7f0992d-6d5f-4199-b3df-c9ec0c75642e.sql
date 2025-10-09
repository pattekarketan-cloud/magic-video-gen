-- Create storage bucket for user uploaded images
INSERT INTO storage.buckets (id, name, public)
VALUES ('ugc-video-inputs', 'ugc-video-inputs', false)
ON CONFLICT (id) DO NOTHING;

-- Create RLS policies for ugc-video-inputs bucket
CREATE POLICY "Users can upload their own images"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'ugc-video-inputs' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can view their own images"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'ugc-video-inputs' AND
  auth.uid()::text = (storage.foldername(name))[1]
);