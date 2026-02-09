-- Manually confirm the Master Account
-- Run this in Supabase SQL Editor to bypass email verification

UPDATE auth.users
SET email_confirmed_at = now()
WHERE email = 'master@theinstitute.com';
