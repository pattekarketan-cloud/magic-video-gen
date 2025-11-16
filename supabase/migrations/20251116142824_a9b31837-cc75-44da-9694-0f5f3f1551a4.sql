-- Allow users to view profiles of people they referred
CREATE POLICY "Users can view their referrals' profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  user_id IN (
    SELECT referred_user_id 
    FROM public.user_referrals 
    WHERE referrer_user_id = auth.uid()
  )
);