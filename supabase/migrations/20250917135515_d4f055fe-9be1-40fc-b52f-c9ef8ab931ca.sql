-- Fix the update_user_credits_debug function to handle NULL credits properly
CREATE OR REPLACE FUNCTION public.update_user_credits_debug(p_user_id uuid, p_amount integer, p_type text, p_description text, p_razorpay_payment_id text DEFAULT NULL::text, p_package_type text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_result jsonb;
  v_rows_affected integer;
BEGIN
  -- Insert transaction record
  INSERT INTO public.credit_transactions (
    user_id, 
    type, 
    amount, 
    description, 
    razorpay_payment_id, 
    package_type
  ) VALUES (
    p_user_id, 
    p_type, 
    p_amount, 
    p_description, 
    p_razorpay_payment_id, 
    p_package_type
  );
  
  -- Update user credits with better error tracking and NULL handling
  IF p_type = 'purchase' THEN
    UPDATE public.profiles 
    SET credits = COALESCE(credits, 0) + p_amount,
        updated_at = now()
    WHERE user_id = p_user_id;
    
    GET DIAGNOSTICS v_rows_affected = ROW_COUNT;
    
    IF v_rows_affected = 0 THEN
      RETURN jsonb_build_object('success', false, 'error', 'No profile found for user', 'user_id', p_user_id);
    END IF;
    
  ELSIF p_type = 'deduction' THEN
    UPDATE public.profiles 
    SET credits = COALESCE(credits, 0) - p_amount,
        updated_at = now()
    WHERE user_id = p_user_id AND COALESCE(credits, 0) >= p_amount;
    
    GET DIAGNOSTICS v_rows_affected = ROW_COUNT;
    
    IF v_rows_affected = 0 THEN
      RETURN jsonb_build_object('success', false, 'error', 'Insufficient credits or no profile found');
    END IF;
  END IF;
  
  RETURN jsonb_build_object('success', true, 'rows_affected', v_rows_affected);
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM, 'sqlstate', SQLSTATE);
END;
$function$;