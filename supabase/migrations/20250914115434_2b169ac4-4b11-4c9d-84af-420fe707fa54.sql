CREATE OR REPLACE FUNCTION public.redeem_coupon(p_email text, p_coupon_code text, p_user_id uuid DEFAULT NULL::uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_credits INTEGER;
  v_result JSON;
BEGIN
  -- Check if coupon is valid and get credits
  IF p_coupon_code = 'DEMO100' THEN
    v_credits := 10;
  ELSE
    RETURN json_build_object('success', false, 'message', 'Invalid coupon code');
  END IF;
  
  -- Check if coupon already used by this email
  IF EXISTS (SELECT 1 FROM public.coupon_redemptions WHERE email = p_email AND coupon_code = p_coupon_code) THEN
    RETURN json_build_object('success', false, 'message', 'Coupon already used for this email');
  END IF;
  
  -- Insert coupon redemption record
  INSERT INTO public.coupon_redemptions (email, coupon_code, credits_awarded, user_id)
  VALUES (p_email, p_coupon_code, v_credits, p_user_id);
  
  -- If user is logged in, update their credits
  IF p_user_id IS NOT NULL THEN
    UPDATE public.profiles 
    SET credits = credits + v_credits 
    WHERE user_id = p_user_id;
    
    -- Insert credit transaction
    INSERT INTO public.credit_transactions (
      user_id, 
      type, 
      amount, 
      description, 
      package_type
    ) VALUES (
      p_user_id, 
      'coupon', 
      v_credits, 
      'Coupon redemption: ' || p_coupon_code, 
      'coupon'
    );
  END IF;
  
  RETURN json_build_object('success', true, 'credits', v_credits, 'message', 'Coupon redeemed successfully!');
END;
$function$