-- Ensure all existing users have referral codes
UPDATE public.profiles
SET referral_code = generate_referral_code()
WHERE referral_code IS NULL;

-- Make referral_code NOT NULL now that all users have one
ALTER TABLE public.profiles
ALTER COLUMN referral_code SET NOT NULL;