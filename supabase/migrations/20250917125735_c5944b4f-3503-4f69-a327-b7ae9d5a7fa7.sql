-- Fix missing credits for user shashikantpattekar33@gmail.com
-- User made payment but didn't receive 10 credits due to webhook failure
UPDATE public.profiles 
SET credits = credits + 10,
    updated_at = now()
WHERE user_id = '7760e039-947f-4d23-ab6b-9ebb21a79a38';

-- Also check if there are any other recent failed credit updates
-- by looking for transactions without corresponding credit increases
UPDATE public.profiles p
SET credits = (
  SELECT COALESCE(SUM(ct.amount), 0) 
  FROM public.credit_transactions ct 
  WHERE ct.user_id = p.user_id 
  AND ct.type = 'purchase'
  AND ct.created_at > '2025-09-17 00:00:00'
) + 
-- Add any existing credits from before today
(SELECT COALESCE(credits, 0) FROM public.profiles p2 WHERE p2.user_id = p.user_id AND p2.updated_at < '2025-09-17 00:00:00')
WHERE p.user_id IN (
  SELECT DISTINCT ct.user_id 
  FROM public.credit_transactions ct 
  WHERE ct.created_at > '2025-09-17 00:00:00' 
  AND ct.type = 'purchase'
);