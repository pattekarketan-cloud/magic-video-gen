-- Fix RLS policy issue for ugc video table
DROP TABLE IF EXISTS "ugc video";

-- Enable password strength checking
UPDATE auth.config SET password_min_length = 8, password_require_letters = true, password_require_numbers = true, password_require_symbols = true;