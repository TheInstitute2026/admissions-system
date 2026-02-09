-- Query to view user profile data stored in Supabase Auth Metadata
select 
  id, 
  email, 
  raw_user_meta_data->>'display_name' as display_name,
  raw_user_meta_data->>'job_title' as job_title,
  raw_user_meta_data->>'phone' as phone,
  raw_user_meta_data->>'bio' as bio,
  created_at,
  last_sign_in_at
from auth.users;
