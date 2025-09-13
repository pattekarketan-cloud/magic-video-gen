-- Add credits system to user profiles
ALTER TABLE public.profiles ADD COLUMN credits INTEGER DEFAULT 0;

-- Create credit transactions table to track purchases and usage
CREATE TABLE public.credit_transactions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('purchase', 'deduction')),
  amount INTEGER NOT NULL,
  description TEXT NOT NULL,
  razorpay_payment_id TEXT,
  package_type TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on credit_transactions
ALTER TABLE public.credit_transactions ENABLE ROW LEVEL SECURITY;

-- Create policies for credit_transactions
CREATE POLICY "Users can view their own credit transactions" 
ON public.credit_transactions 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own credit transactions" 
ON public.credit_transactions 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

-- Create function to update user credits
CREATE OR REPLACE FUNCTION public.update_user_credits(
  p_user_id UUID,
  p_amount INTEGER,
  p_type TEXT,
  p_description TEXT,
  p_razorpay_payment_id TEXT DEFAULT NULL,
  p_package_type TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
  
  -- Update user credits
  IF p_type = 'purchase' THEN
    UPDATE public.profiles 
    SET credits = credits + p_amount 
    WHERE user_id = p_user_id;
  ELSIF p_type = 'deduction' THEN
    UPDATE public.profiles 
    SET credits = credits - p_amount 
    WHERE user_id = p_user_id AND credits >= p_amount;
    
    -- Check if update was successful
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Insufficient credits';
    END IF;
  END IF;
  
  RETURN TRUE;
END;
$$;