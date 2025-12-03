-- Fix users who should have positive balances but were incorrectly set to 0

-- vasugandhi26@gmail.com - should have 65 credits
UPDATE profiles SET credits = 65 WHERE user_id = '73f915b1-26b3-4d37-a103-ffd22400e825';

-- amitgundhaiya@gmail.com - should have 75 credits
UPDATE profiles SET credits = 75 WHERE user_id = '81cc3fe0-76ee-492d-8578-d76f15ed971d';

-- digiprashant00@gmail.com - should have 100 credits
UPDATE profiles SET credits = 100 WHERE user_id = '37dcd00e-d2e2-480e-a5da-deb7c5a8b219';

-- ranamayur674@gmail.com - should have 105 credits
UPDATE profiles SET credits = 105 WHERE user_id = '3f6bb5f9-c4b1-4d44-ba54-62bbdff549bd';

-- shivamg2452003@gmail.com - should have 90 credits
UPDATE profiles SET credits = 90 WHERE user_id = '8512bd03-caac-4e9c-99cf-8abe8049ca54';

-- moharpattekar@gmail.com - should have 5325 credits (currently has 790)
UPDATE profiles SET credits = 5325 WHERE user_id = '089f7b63-f1f9-4a3f-ad1d-6368adf3cd90';