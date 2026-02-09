-- Create a specific table to track public user information and status
create table if not exists public.managed_users (
  id uuid references auth.users on delete cascade not null primary key,
  email text,
  display_name text,
  role text default 'user',
  is_banned boolean default false,
  last_sign_in_at timestamptz,
  created_at timestamptz default timezone('utc'::text, now()),
  updated_at timestamptz default timezone('utc'::text, now())
);

-- RLS Policies
alter table public.managed_users enable row level security;

-- Master can view all, Update all
-- Regular users can view only themselves (or maybe basic info of others if needed, but strict is better)
create policy "Master can do everything"
  on public.managed_users
  for all
  to authenticated
  using (auth.jwt() ->> 'email' = 'master@theinstitute.com')
  with check (auth.jwt() ->> 'email' = 'master@theinstitute.com');

create policy "Users can view own data"
  on public.managed_users
  for select
  to authenticated
  using (auth.uid() = id);

-- Trigger to handle New User Creation
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.managed_users (id, email, display_name, created_at, last_sign_in_at)
  values (
    new.id, 
    new.email, 
    new.raw_user_meta_data->>'display_name', 
    new.created_at,
    new.last_sign_in_at
  );
  return new;
end;
$$ language plpgsql security definer;

-- Trigger execution
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Trigger to handle User Login (Update timestamp)
-- Note: auth.users updates last_sign_in_at, we want to reflect that
create or replace function public.handle_user_login()
returns trigger as $$
begin
  update public.managed_users
  set last_sign_in_at = new.last_sign_in_at
  where id = new.id;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_login on auth.users;
create trigger on_auth_user_login
  after update on auth.users
  for each row
  when (old.last_sign_in_at is distinct from new.last_sign_in_at)
  execute procedure public.handle_user_login();

-- Trigger to sync Metadata updates (Display Name, etc)
create or replace function public.handle_user_update()
returns trigger as $$
begin
  update public.managed_users
  set display_name = new.raw_user_meta_data->>'display_name'
  where id = new.id;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_meta_update on auth.users;
create trigger on_auth_user_meta_update
  after update on auth.users
  for each row
  when (old.raw_user_meta_data is distinct from new.raw_user_meta_data)
  execute procedure public.handle_user_update();

-- Backfill existing users (First time run helper)
insert into public.managed_users (id, email, display_name, created_at, last_sign_in_at)
select 
    id, 
    email, 
    raw_user_meta_data->>'display_name', 
    created_at, 
    last_sign_in_at
from auth.users
on conflict (id) do nothing;
