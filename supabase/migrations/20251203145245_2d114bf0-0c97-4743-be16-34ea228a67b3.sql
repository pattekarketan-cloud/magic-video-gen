
-- Step 1: Delete duplicate transactions (keep only the first one per payment_id)
DELETE FROM credit_transactions
WHERE id IN (
  SELECT id FROM (
    SELECT 
      id,
      ROW_NUMBER() OVER (PARTITION BY razorpay_payment_id ORDER BY created_at ASC) as rn
    FROM credit_transactions
    WHERE type = 'purchase' 
      AND razorpay_payment_id IS NOT NULL
      AND description LIKE '%Purchase%'
  ) ranked
  WHERE rn > 1
);

-- Step 2: Fix vasugandhi26@gmail.com - has 500 excess (2 payments with 200+200+100 excess)
UPDATE profiles 
SET credits = credits - 500 
WHERE email = 'vasugandhi26@gmail.com';

-- Step 3: Fix shivamg2452003@gmail.com - has 200 excess
UPDATE profiles 
SET credits = credits - 200 
WHERE email = 'shivamg2452003@gmail.com';

-- Step 4: Fix moharpattekar@gmail.com - has 100 excess
UPDATE profiles 
SET credits = credits - 100 
WHERE email = 'moharpattekar@gmail.com';

-- Step 5: Fix shubhamchandel350@gmail.com - has 100 excess
UPDATE profiles 
SET credits = credits - 100 
WHERE email = 'shubhamchandel350@gmail.com';

-- Step 6: Fix shashikantpattekar33@gmail.com - has 100 excess (but already at 0)
UPDATE profiles 
SET credits = GREATEST(0, credits - 100) 
WHERE email = 'shashikantpattekar33@gmail.com';

-- Step 7: Fix sales@softwavefans.com - has 100 excess (but already at 0)
UPDATE profiles 
SET credits = GREATEST(0, credits - 100) 
WHERE email = 'sales@softwavefans.com';

-- Step 8: Fix siddarth.jaiswal@gmail.com - has 100 excess (but already at 0)
UPDATE profiles 
SET credits = GREATEST(0, credits - 100) 
WHERE email = 'siddarth.jaiswal@gmail.com';

-- Step 9: Fix ranamayur674@gmail.com - has 100 excess
UPDATE profiles 
SET credits = GREATEST(0, credits - 100) 
WHERE email = 'ranamayur674@gmail.com';

-- Step 10: Fix contacttkunalkumar@gmail.com - has 10 excess
UPDATE profiles 
SET credits = credits - 10 
WHERE email = 'contacttkunalkumar@gmail.com';

-- Step 11: Fix durgesh052016@gmail.com - has 10 excess
UPDATE profiles 
SET credits = credits - 10 
WHERE email = 'durgesh052016@gmail.com';

-- Step 12: Fix amitgundhaiya@gmail.com - has 200 excess
UPDATE profiles 
SET credits = credits - 200 
WHERE email = 'amitgundhaiya@gmail.com';
