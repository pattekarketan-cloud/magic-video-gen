-- Fix security vulnerability: Restrict beta user access to own email only
DROP POLICY IF EXISTS "Users can check beta access" ON public.beta_users_32sec;

-- Create new restrictive policy that only allows users to check their own beta status
CREATE POLICY "Users can check their own beta access" 
ON public.beta_users_32sec 
FOR SELECT 
USING (auth.uid() IS NOT NULL AND email = get_current_user_email());