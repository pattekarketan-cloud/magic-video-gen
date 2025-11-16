-- Drop the incorrect unique constraint that prevents multiple referrals
ALTER TABLE public.user_referrals 
DROP CONSTRAINT IF EXISTS user_referrals_referrer_user_id_referral_code_key;

-- Add correct unique constraint on referred_user_id to prevent same user being referred twice
ALTER TABLE public.user_referrals 
ADD CONSTRAINT user_referrals_referred_user_id_unique UNIQUE (referred_user_id);

-- Now manually fix the user who didn't get credited
-- Find the referrer for referral code EFE15F4E
DO $$
DECLARE
  v_referrer_id UUID;
  v_referred_user_id UUID := '4ea07f86-ebc9-4d8e-8360-ec58c938e290';
  v_referral_code TEXT := 'EFE15F4E';
BEGIN
  -- Get referrer user id from the referral code
  SELECT user_id INTO v_referrer_id 
  FROM public.profiles 
  WHERE referral_code = v_referral_code;

  -- Only proceed if we found the referrer and referral doesn't already exist
  IF v_referrer_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.user_referrals WHERE referred_user_id = v_referred_user_id
  ) THEN
    -- Create the referral relationship
    INSERT INTO public.user_referrals (
      referrer_user_id, 
      referred_user_id, 
      referral_code,
      signup_bonus_paid
    ) VALUES (
      v_referrer_id,
      v_referred_user_id,
      v_referral_code,
      true
    );

    -- Credit 10rs to the new user's main credits
    UPDATE public.profiles 
    SET credits = credits + 10 
    WHERE user_id = v_referred_user_id;

    -- Add transaction record
    INSERT INTO public.credit_transactions (
      user_id, 
      type, 
      amount, 
      description, 
      package_type
    ) VALUES (
      v_referred_user_id,
      'purchase',
      10,
      'Signup bonus for joining via referral code ' || v_referral_code,
      'signup_bonus'
    );
  END IF;
END $$;