-- Convert credits to rupees (1 credit = 10 rupees)
-- Multiply all existing credits by 10
UPDATE public.profiles SET credits = credits * 10;

-- Multiply all transaction amounts by 10
UPDATE public.credit_transactions SET amount = amount * 10;

-- Add comment to clarify the system now uses rupees
COMMENT ON COLUMN public.profiles.credits IS 'User balance in rupees (₹)';
COMMENT ON COLUMN public.credit_transactions.amount IS 'Transaction amount in rupees (₹)';