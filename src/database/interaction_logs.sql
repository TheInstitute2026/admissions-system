-- Create Interaction Logs Table (History)
-- Linked to employer_connections

create table if not exists interaction_logs (
  id uuid default gen_random_uuid() primary key,
  connection_id bigint references employer_connections(id) on delete cascade not null,
  type text not null check (type in ('Phone', 'Email', 'LinkedIn', 'Meeting', 'Message', 'Other')),
  outcome text check (outcome in ('Answered', 'No Answer', 'Left Voicemail', 'Positive', 'Negative', 'Follow-up Needed', 'Busy', 'Wrong Number')),
  notes text,
  date date default current_date,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS
alter table interaction_logs enable row level security;

-- Policy
create policy "Enable all access for all users" on interaction_logs
for all using (true) with check (true);
