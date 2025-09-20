-- Create beta users table for 1 minute videos
CREATE TABLE public.beta_users_1min (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.beta_users_1min ENABLE ROW LEVEL SECURITY;

-- Create policies for beta_users_1min
CREATE POLICY "Users can check their own beta access" 
ON public.beta_users_1min 
FOR SELECT 
USING (auth.uid() IS NOT NULL AND email = get_current_user_email());

CREATE POLICY "Admins can manage beta users" 
ON public.beta_users_1min 
FOR ALL 
USING (true) 
WITH CHECK (true);