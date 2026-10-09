-- Focus app — Supabase schema
-- Run this in the SQL editor of your Supabase project (Dashboard → SQL Editor).

-- ============ profiles ============
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: read own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles: insert own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles: update own" on public.profiles
  for update using (auth.uid() = id);

-- Auto-create a profile whenever a user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles for accounts created before this schema was applied.
insert into public.profiles (id, email, full_name, avatar_url)
select
  u.id,
  u.email,
  coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
  u.raw_user_meta_data ->> 'avatar_url'
from auth.users u
on conflict (id) do nothing;

-- ============ goals ============
create table if not exists public.goals (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  description text not null default '',
  daily_target integer not null default 30 check (daily_target > 0),
  weekly_target integer not null default 150 check (weekly_target > 0),
  deadline date,
  color text not null default '#6366F1',
  icon text not null default 'flag',
  completed boolean not null default false,
  blocked_apps jsonb not null default '[]'::jsonb,
  reminder_interval_hours integer,
  reminder_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists goals_user_idx on public.goals (user_id, created_at desc);
-- If the table already existed from an earlier run, add the newer columns.
alter table public.goals add column if not exists blocked_apps jsonb not null default '[]'::jsonb;
alter table public.goals add column if not exists reminder_interval_hours integer;
alter table public.goals add column if not exists reminder_message text;

alter table public.goals enable row level security;

create policy "goals: read own" on public.goals
  for select using (auth.uid() = user_id);
create policy "goals: insert own" on public.goals
  for insert with check (auth.uid() = user_id);
create policy "goals: update own" on public.goals
  for update using (auth.uid() = user_id);
create policy "goals: delete own" on public.goals
  for delete using (auth.uid() = user_id);

-- ============ focus_sessions ============
create table if not exists public.focus_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete set null,
  mode text not null check (mode in ('pomodoro', 'deepwork', 'custom')),
  kind text not null check (kind in ('focus', 'break')),
  started_at timestamptz not null,
  ended_at timestamptz not null,
  duration integer not null check (duration >= 0),
  completed boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists sessions_user_started_idx
  on public.focus_sessions (user_id, started_at desc);

alter table public.focus_sessions enable row level security;

create policy "sessions: read own" on public.focus_sessions
  for select using (auth.uid() = user_id);
create policy "sessions: insert own" on public.focus_sessions
  for insert with check (auth.uid() = user_id);
create policy "sessions: update own" on public.focus_sessions
  for update using (auth.uid() = user_id);
create policy "sessions: delete own" on public.focus_sessions
  for delete using (auth.uid() = user_id);

-- ============ statistics (daily aggregates) ============
create table if not exists public.statistics (
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  minutes integer not null default 0,
  sessions integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

alter table public.statistics enable row level security;

create policy "statistics: read own" on public.statistics
  for select using (auth.uid() = user_id);
create policy "statistics: upsert own" on public.statistics
  for insert with check (auth.uid() = user_id);
create policy "statistics: update own" on public.statistics
  for update using (auth.uid() = user_id);

-- ============ user_settings ============
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  language text not null default 'en' check (language in ('en', 'so', 'ar')),
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  daily_goal_minutes integer not null default 120,
  modes jsonb not null default '{}'::jsonb,
  auto_start_break boolean not null default true,
  auto_start_next boolean not null default false,
  sound_enabled boolean not null default true,
  vibration_enabled boolean not null default true,
  notification_prefs jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;

create policy "settings: read own" on public.user_settings
  for select using (auth.uid() = user_id);
create policy "settings: insert own" on public.user_settings
  for insert with check (auth.uid() = user_id);
create policy "settings: update own" on public.user_settings
  for update using (auth.uid() = user_id);

-- ============ notifications (log of scheduled reminders) ============
create table if not exists public.notifications (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in ('session', 'break', 'dailyGoal', 'deadline', 'streak')),
  title text not null,
  body text not null default '',
  scheduled_for timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx
  on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

create policy "notifications: read own" on public.notifications
  for select using (auth.uid() = user_id);
create policy "notifications: insert own" on public.notifications
  for insert with check (auth.uid() = user_id);
create policy "notifications: delete own" on public.notifications
  for delete using (auth.uid() = user_id);

-- ============ subscriptions (Focus Som Premium via SifaloPay) ============
-- One row per user. Written ONLY by the Edge Functions (service role) after a
-- confirmed SifaloPay payment; users may read their own row but never write it.
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text not null check (plan in ('monthly', 'quarterly', 'yearly')),
  status text not null default 'pending'
    check (status in ('pending', 'active', 'expired', 'failed', 'cancelled')),
  current_period_end timestamptz,
  last_sid text,
  last_order_id text,
  last_account text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- If the table already existed from an earlier run: add newer columns and
-- widen the plan check constraint to allow the 'quarterly' tier.
alter table public.subscriptions add column if not exists last_order_id text;
do $$ begin
  alter table public.subscriptions drop constraint if exists subscriptions_plan_check;
  alter table public.subscriptions add constraint subscriptions_plan_check
    check (plan in ('monthly', 'quarterly', 'yearly'));
exception when undefined_table then null;
end $$;

alter table public.subscriptions enable row level security;

-- Read-only for the owner. No insert/update/delete policies => only the
-- service role (Edge Functions) can modify subscription state.
create policy "subscriptions: read own" on public.subscriptions
  for select using (auth.uid() = user_id);

-- ============ realtime ============
alter publication supabase_realtime add table public.goals;
alter publication supabase_realtime add table public.focus_sessions;
alter publication supabase_realtime add table public.subscriptions;

-- ============ storage (avatars) ============
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy "avatars: public read" on storage.objects
  for select using (bucket_id = 'avatars');
create policy "avatars: user upload" on storage.objects
  for insert with check (
    bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]
  );
create policy "avatars: user update" on storage.objects
  for update using (
    bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]
  );

-- ============ delete account (called from the app) ============
create or replace function public.delete_user()
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_user() from public;
grant execute on function public.delete_user() to authenticated;
