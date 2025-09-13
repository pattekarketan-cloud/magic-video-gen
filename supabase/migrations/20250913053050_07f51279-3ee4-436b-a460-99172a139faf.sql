-- Fix credit_transactions type constraint to allow 'coupon' type
ALTER TABLE public.credit_transactions 
DROP CONSTRAINT IF EXISTS credit_transactions_type_check;

-- Add updated constraint that allows purchase, deduction, and coupon
ALTER TABLE public.credit_transactions 
ADD CONSTRAINT credit_transactions_type_check 
CHECK (type IN ('purchase', 'deduction', 'coupon'));