-- Remove the incorrect manual credit fix - user only made one 100rs payment for 10 credits
-- Remove the 20 credits that were incorrectly added

-- First, remove the 20 credits from user profile
UPDATE public.profiles 
SET credits = credits - 20 
WHERE user_id = '089f7b63-f1f9-4a3f-ad1d-6368adf3cd90';

-- Delete the incorrect manual fix transaction
DELETE FROM public.credit_transactions 
WHERE user_id = '089f7b63-f1f9-4a3f-ad1d-6368adf3cd90' 
AND description LIKE '%Manual credit fix%';