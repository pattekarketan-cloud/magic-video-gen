-- Fix current user's credits by calculating total from transactions
UPDATE public.profiles 
SET credits = (
  SELECT COALESCE(SUM(
    CASE 
      WHEN type = 'purchase' OR type = 'coupon' THEN amount
      WHEN type = 'deduction' THEN -amount
      ELSE 0 
    END
  ), 0)
  FROM credit_transactions 
  WHERE user_id = profiles.user_id
)
WHERE user_id = '7760e039-947f-4d23-ab6b-9ebb21a79a38';