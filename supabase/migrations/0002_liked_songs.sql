-- F12: Liked Songs — a virtual playlist that aggregates hearted tracks.

create table public.liked_songs (
  user_id uuid not null references public.users (id) on delete cascade,
  video_id text not null,
  title text not null,
  channel text not null default '',
  thumbnail text not null default '',
  duration integer,
  added_at timestamptz not null default now(),
  constraint liked_songs_user_video_unique unique (user_id, video_id)
);

create index liked_songs_user_id_idx on public.liked_songs (user_id);

alter table public.liked_songs enable row level security;

create policy "liked_songs select own"
on public.liked_songs for select
using (auth.uid() = user_id);

create policy "liked_songs insert own"
on public.liked_songs for insert
with check (auth.uid() = user_id);

create policy "liked_songs delete own"
on public.liked_songs for delete
using (auth.uid() = user_id);
