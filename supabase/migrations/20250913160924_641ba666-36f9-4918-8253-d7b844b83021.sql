-- Fix RLS security vulnerability in coupon_redemptions table
-- The current policy allows potential data leakage through email matching

-- Drop the existing vulnerable policies
DROP POLICY IF EXISTS "Users can view their own coupon redemptions" ON public.coupon_redemptions;
DROP POLICY IF EXISTS "Users can insert coupon redemptions" ON public.coupon_redemptions;

-- Create a security definer function to safely check user email
CREATE OR REPLACE FUNCTION public.get_current_user_email()
RETURNS TEXT AS $$
  SELECT email FROM auth.users WHERE id = auth.uid();
$$ LANGUAGE SQL SECURITY DEFINER STABLE SET search_path = public;

-- Create more secure RLS policies
-- Policy 1: Users can only view their own coupon redemptions (authenticated users)
CREATE POLICY "Users can view their own coupon redemptions" 
ON public.coupon_redemptions 
FOR SELECT 
USING (
  -- Only allow if user is authenticated and it's their redemption
  auth.uid() IS NOT NULL AND (
    auth.uid() = user_id OR 
    (user_id IS NULL AND email = public.get_current_user_email())
  )
);

-- Policy 2: Users can insert coupon redemptions (both authenticated and anonymous)
CREATE POLICY "Users can insert coupon redemptions" 
ON public.coupon_redemptions 
FOR INSERT 
WITH CHECK (
  -- For authenticated users: must match their user_id or email
  (auth.uid() IS NOT NULL AND (
    auth.uid() = user_id OR 
    (user_id IS NULL AND email = public.get_current_user_email())
  )) OR
  -- For anonymous users: allow insert but don't expose existing data
  (auth.uid() IS NULL AND user_id IS NULL)
);