create table if not exists public.questions (
  id text primary key,
  title text not null,
  topic text not null,
  difficulty text not null default 'Unrated',
  question text not null default '',
  approach text not null default '',
  solution text not null default '',
  time_complexity text not null default '',
  space_complexity text not null default '',
  source_path text not null,
  leetcode_slug text not null,
  leetcode_url text not null,
  topic_order integer not null default 0,
  sort_order integer not null default 0
);

create index if not exists questions_topic_sort_idx
  on public.questions (topic_order, sort_order);
create index if not exists questions_leetcode_slug_idx
  on public.questions (leetcode_slug);

create table if not exists public.user_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  question_id text not null references public.questions (id) on delete cascade,
  status text not null default 'not-started'
    check (status in ('not-started', 'in-progress', 'solved', 'review')),
  attempts integer not null default 0 check (attempts >= 0),
  confidence integer not null default 0 check (confidence between 0 and 5),
  notes text not null default '',
  last_practiced date,
  practice_dates date[] not null default '{}',
  next_review date,
  leetcode_slug text,
  updated_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

create index if not exists user_progress_review_idx
  on public.user_progress (user_id, next_review);

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  daily_goal integer not null default 3 check (daily_goal between 1 and 20),
  updated_at timestamptz not null default now()
);

create table if not exists public.extension_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

alter table public.questions enable row level security;
alter table public.user_progress enable row level security;
alter table public.user_settings enable row level security;
alter table public.extension_tokens enable row level security;

drop policy if exists "Signed-in users can read the question catalog" on public.questions;
create policy "Signed-in users can read the question catalog"
  on public.questions for select to authenticated using (true);

drop policy if exists "Users manage their own progress" on public.user_progress;
create policy "Users manage their own progress"
  on public.user_progress for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage their own settings" on public.user_settings;
create policy "Users manage their own settings"
  on public.user_settings for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

revoke all on public.extension_tokens from anon, authenticated;
grant select on public.questions to authenticated;
grant select, insert, update, delete on public.user_progress to authenticated;
grant select, insert, update, delete on public.user_settings to authenticated;
