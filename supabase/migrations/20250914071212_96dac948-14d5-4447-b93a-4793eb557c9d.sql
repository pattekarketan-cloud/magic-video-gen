UPDATE video_generations 
SET status = 'completed', 
    video_url = 'https://tfotndzuhrdwpgwtspma.supabase.co/storage/v1/object/public/videos/test-video.mp4',
    updated_at = now(),
    webhook_response = '{"test": "manual_completion", "completed_at": "2025-09-14T07:10:00Z"}'::jsonb
WHERE id = 'e63ae335-48f9-4e02-923a-c91664fe5ee0';