-- Create a function to fix signup bonus location
CREATE OR REPLACE FUNCTION fix_signup_bonus_balance(p_user_id UUID, p_amount NUMERIC)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_credits INTEGER;
  v_referral_balance NUMERIC;
BEGIN
  -- Get current balances
  SELECT credits, referral_balance INTO v_credits, v_referral_balance
  FROM profiles
  WHERE user_id = p_user_id;
  
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'User not found');
  END IF;
  
  -- Move amount from referral_balance to credits
  UPDATE profiles
  SET credits = credits + p_amount::INTEGER,
      referral_balance = GREATEST(0, referral_balance - p_amount)
  WHERE user_id = p_user_id;
  
  -- Add transaction record
  INSERT INTO credit_transactions (user_id, type, amount, description, package_type)
  VALUES (p_user_id, 'purchase', p_amount::INTEGER, 'Signup bonus correction - moved from referral balance to main credits', 'signup_bonus');
  
  -- Return updated balances
  RETURN json_build_object(
    'success', true,
    'old_credits', v_credits,
    'old_referral_balance', v_referral_balance,
    'amount_moved', p_amount
  );
END;
$$;

-- Execute the fix for the specific user
SELECT fix_signup_bonus_balance('300f701b-d888-49b4-b145-591166cc7e14', 10);