-- Create referral_credits table to track affiliate earnings
CREATE TABLE public.referral_credits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount DECIMAL(10, 2) NOT NULL DEFAULT 0,
  earned_from_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  earned_from_generation_id UUID,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('signup_bonus', 'commission', 'withdrawal', 'moved_to_balance', 'expired')),
  description TEXT NOT NULL,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (now() + interval '1 year'),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  is_expired BOOLEAN DEFAULT FALSE
);

-- Create user_referrals table to track referral relationships
CREATE TABLE public.user_referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_code TEXT NOT NULL,
  signup_bonus_paid BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(referred_user_id),
  UNIQUE(referrer_user_id, referral_code)
);

-- Create withdrawal_requests table
CREATE TABLE public.withdrawal_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount DECIMAL(10, 2) NOT NULL CHECK (amount >= 100),
  upi_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'rejected')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  processed_at TIMESTAMP WITH TIME ZONE
);

-- Add referral_code to profiles table
ALTER TABLE public.profiles
ADD COLUMN referral_code TEXT UNIQUE,
ADD COLUMN referral_balance DECIMAL(10, 2) DEFAULT 0;

-- Create indexes for better performance
CREATE INDEX idx_referral_credits_user_id ON public.referral_credits(user_id);
CREATE INDEX idx_referral_credits_earned_from ON public.referral_credits(earned_from_user_id);
CREATE INDEX idx_referral_credits_expires_at ON public.referral_credits(expires_at) WHERE is_expired = FALSE;
CREATE INDEX idx_user_referrals_referrer ON public.user_referrals(referrer_user_id);
CREATE INDEX idx_user_referrals_referred ON public.user_referrals(referred_user_id);
CREATE INDEX idx_user_referrals_code ON public.user_referrals(referral_code);
CREATE INDEX idx_withdrawal_requests_user ON public.withdrawal_requests(user_id);

-- Enable RLS on new tables
ALTER TABLE public.referral_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;

-- RLS Policies for referral_credits
CREATE POLICY "Users can view their own referral credits"
  ON public.referral_credits FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own referral credits"
  ON public.referral_credits FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- RLS Policies for user_referrals
CREATE POLICY "Users can view their referrals"
  ON public.user_referrals FOR SELECT
  USING (auth.uid() = referrer_user_id OR auth.uid() = referred_user_id);

CREATE POLICY "Users can insert referrals"
  ON public.user_referrals FOR INSERT
  WITH CHECK (auth.uid() = referred_user_id);

-- RLS Policies for withdrawal_requests
CREATE POLICY "Users can view their own withdrawal requests"
  ON public.withdrawal_requests FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create withdrawal requests"
  ON public.withdrawal_requests FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Function to generate unique referral code
CREATE OR REPLACE FUNCTION public.generate_referral_code()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code TEXT;
  v_exists BOOLEAN;
BEGIN
  LOOP
    v_code := UPPER(substring(md5(random()::text) from 1 for 8));
    SELECT EXISTS(SELECT 1 FROM public.profiles WHERE referral_code = v_code) INTO v_exists;
    EXIT WHEN NOT v_exists;
  END LOOP;
  RETURN v_code;
END;
$$;

-- Function to assign referral code on profile creation
CREATE OR REPLACE FUNCTION public.assign_referral_code()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.referral_code IS NULL THEN
    NEW.referral_code := generate_referral_code();
  END IF;
  RETURN NEW;
END;
$$;

-- Trigger to auto-assign referral codes
CREATE TRIGGER set_referral_code_on_insert
  BEFORE INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_referral_code();

-- Function to update referral balance from credits
CREATE OR REPLACE FUNCTION public.update_referral_balance()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.transaction_type IN ('signup_bonus', 'commission') THEN
    UPDATE public.profiles
    SET referral_balance = referral_balance + NEW.amount
    WHERE user_id = NEW.user_id;
  ELSIF NEW.transaction_type IN ('withdrawal', 'moved_to_balance') THEN
    UPDATE public.profiles
    SET referral_balance = referral_balance - NEW.amount
    WHERE user_id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$;

-- Trigger to update referral balance
CREATE TRIGGER update_balance_on_credit_change
  AFTER INSERT ON public.referral_credits
  FOR EACH ROW
  EXECUTE FUNCTION public.update_referral_balance();

-- Function to expire old credits (to be called periodically)
CREATE OR REPLACE FUNCTION public.expire_old_referral_credits()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Mark expired credits
  UPDATE public.referral_credits
  SET is_expired = TRUE
  WHERE expires_at < now() AND is_expired = FALSE
    AND transaction_type IN ('signup_bonus', 'commission');
  
  -- Deduct expired amounts from balances
  UPDATE public.profiles p
  SET referral_balance = referral_balance - COALESCE(
    (SELECT SUM(amount) 
     FROM public.referral_credits 
     WHERE user_id = p.user_id 
       AND is_expired = TRUE 
       AND transaction_type IN ('signup_bonus', 'commission')
       AND created_at > now() - interval '1 minute'), 0
  )
  WHERE EXISTS (
    SELECT 1 FROM public.referral_credits
    WHERE user_id = p.user_id 
      AND is_expired = TRUE
      AND created_at > now() - interval '1 minute'
  );
END;
$$;