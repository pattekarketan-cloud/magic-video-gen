-- Manual credit fix for user who made payments but didn't receive credits due to webhook issue
-- User: moharpattekar@gmail.com (089f7b63-f1f9-4a3f-ad1d-6368adf3cd90)
-- Two payments of 10 credits each that weren't processed by webhook

-- Add 20 credits to user (for two 10-credit payments that weren't processed)
UPDATE public.profiles 
SET credits = credits + 20 
WHERE user_id = '089f7b63-f1f9-4a3f-ad1d-6368adf3cd90';

-- Insert credit transaction record for the manual fix
INSERT INTO public.credit_transactions (
  user_id, 
  type, 
  amount, 
  description, 
  package_type
) VALUES (
  '089f7b63-f1f9-4a3f-ad1d-6368adf3cd90', 
  'purchase', 
  20, 
  'Manual credit fix for failed webhook processing - Orders: order_1758111177193_moh20uedo, order_1758110645948_njtxzxna0', 
  'manual_fix'
);