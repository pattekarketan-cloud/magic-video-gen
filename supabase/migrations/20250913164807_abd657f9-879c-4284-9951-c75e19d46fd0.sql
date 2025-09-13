-- Enable real-time for video_generations table
ALTER TABLE video_generations REPLICA IDENTITY FULL;

-- Add table to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE video_generations;