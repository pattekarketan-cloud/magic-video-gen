-- Create storage bucket for audio uploads if it doesn't exist
INSERT INTO storage.buckets (id, name, public)
VALUES ('ugc-video-inputs', 'ugc-video-inputs', false)
ON CONFLICT (id) DO NOTHING;

-- Create storage policies for ugc-video-inputs bucket
CREATE POLICY "Users can upload their own audio files"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'ugc-video-inputs' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users can view their own audio files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'ugc-video-inputs' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users can delete their own audio files"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'ugc-video-inputs' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);