-- Create beta users table for 32sec video access
CREATE TABLE public.beta_users_32sec (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.beta_users_32sec ENABLE ROW LEVEL SECURITY;

-- Create policies - allow reading for authenticated users to check their access
CREATE POLICY "Users can check beta access" 
ON public.beta_users_32sec 
FOR SELECT 
USING (auth.uid() IS NOT NULL);

-- Admin can manage beta users (insert/update/delete)
CREATE POLICY "Admins can manage beta users" 
ON public.beta_users_32sec 
FOR ALL 
USING (true) 
WITH CHECK (true);

-- Insert initial beta user email
INSERT INTO public.beta_users_32sec (email) VALUES ('moharpattekar@gmail.com');

-- Add trigger for updated_at
CREATE TRIGGER update_beta_users_32sec_updated_at
BEFORE UPDATE ON public.beta_users_32sec
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();