
-- Fix negative balances to 0
UPDATE profiles SET credits = 0 WHERE credits < 0;
