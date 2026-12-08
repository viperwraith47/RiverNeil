-- Phase 3: recently played history.
-- Each user's play history is private; the same video updates its timestamp
-- (PK is user_id + video_id, so plays upsert rather than duplicate).

create table public.recently_played (
  user_id uuid not null references public.users (id) on delete cascade,
  video_id text not null,
  title text not null,
  channel text not null default '',
  thumbnail text not null default '',
  duration integer,
  played_at timestamptz not null default now(),
  constraint recently_played_user_video_unique unique (user_id, video_id)
);

create index recently_played_user_played_at_idx
on public.recently_played (user_id, played_at);

alter table public.recently_played enable row level security;

create policy "recently_played select own"
on public.recently_played for select
using (auth.uid() = user_id);

create policy "recently_played insert own"
on public.recently_played for insert
with check (auth.uid() = user_id);

create policy "recently_played update own"
on public.recently_played for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "recently_played delete own"
on public.recently_played for delete
using (auth.uid() = user_id);
