-- 0. Cleanup (Run this if you want to reset the table completely)
DROP TABLE IF EXISTS public.students CASCADE;

-- 1. Create the students table (Updated with UI fields)
create table public.students (
  id uuid default gen_random_uuid() primary key,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  applicant_id bigint references public.applicants(id),
  
  -- Core 
  full_name text not null,
  email text,
  phone text,
  enrollment_number text unique,
  
  -- Props from UI
  course text,
  batch text,
  status text default 'Active', 
  education_level text,     -- New
  prior_experience boolean, -- New
  source text,              -- New
  notes text,

  -- Dates
  start_date date,
  end_date date
);

-- 2. Enable RLS
alter table public.students enable row level security;

-- 3. Policies
create policy "Public Read" on public.students for select using (true);
create policy "Public Insert" on public.students for insert with check (true);
create policy "Public Update" on public.students for update using (true);
create policy "Public Delete" on public.students for delete using (true);

-- 4. MIGRATE DATA: Copy 'Enrolled' applicants to 'students'
insert into public.students (
  applicant_id, full_name, email, phone, course, 
  status, education_level, prior_experience, source, notes, created_at
)
select 
  id, full_name, email, phone, course, 
  'Active', -- Default status for students
  education_level, prior_experience, source, notes, created_at
from public.applicants
where status = 'Enrolled';
