-- Create the students table
create table public.students (
  id uuid default gen_random_uuid() primary key,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  
  -- Link to original applicant record (optional, if you want to track origin)
  applicant_id bigint references public.applicants(id),
  
  -- Core Student Info
  full_name text not null,
  email text,
  phone text,
  enrollment_number text unique,
  
  -- Academic Info
  course text,     -- e.g. 'Electrical', 'Welding'
  batch text,       -- e.g. '2024-A', 'Morning Batch'
  status text default 'Active', -- 'Active', 'Completed', 'Dropped', 'On Hold'
  
  -- Dates
  start_date date,
  end_date date,
  
  -- Additional Data
  notes text,
  address text,
  guardian_name text,
  guardian_phone text
);

-- Enable Row Level Security (RLS)
alter table public.students enable row level security;

-- Create Policy to allow read access (adjust as needed for your auth setup)
-- For development/demo without auth, you might sometimes see:
create policy "Enable read access for all users" on public.students for select using (true);
create policy "Enable insert access for all users" on public.students for insert with check (true);
create policy "Enable update access for all users" on public.students for update using (true);

-- Create an index on frequently searched columns if needed
create index students_email_idx on public.students(email);
create index students_enrollment_idx on public.students(enrollment_number);
