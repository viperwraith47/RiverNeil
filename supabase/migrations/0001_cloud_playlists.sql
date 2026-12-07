-- Phase 3: cloud-synced playlists.
-- Users get a profile row on signup; playlists are private to their owner.

create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id) values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create table public.playlists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  constraint playlists_name_not_blank check (btrim(name) <> '')
);

create index playlists_owner_id_idx on public.playlists (owner_id);

create table public.playlist_items (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid not null references public.playlists (id) on delete cascade,
  video_id text not null,
  title text not null,
  channel text not null default '',
  thumbnail text not null default '',
  duration integer,
  position int not null,
  added_at timestamptz not null default now(),
  constraint playlist_items_playlist_video_unique unique (playlist_id, video_id)
);

create index playlist_items_playlist_id_idx on public.playlist_items (playlist_id);

alter table public.users enable row level security;
alter table public.playlists enable row level security;
alter table public.playlist_items enable row level security;

create policy "users select own"
on public.users for select
using (auth.uid() = id);

create policy "playlists select own"
on public.playlists for select
using (auth.uid() = owner_id);

create policy "playlists insert own"
on public.playlists for insert
with check (auth.uid() = owner_id);

create policy "playlists update own"
on public.playlists for update
using (auth.uid() = owner_id)
with check (auth.uid() = owner_id);

create policy "playlists delete own"
on public.playlists for delete
using (auth.uid() = owner_id);

create policy "playlist_items select own"
on public.playlist_items for select
using (
  exists (
    select 1 from public.playlists
    where playlists.id = playlist_id and playlists.owner_id = auth.uid()
  )
);

create policy "playlist_items insert own"
on public.playlist_items for insert
with check (
  exists (
    select 1 from public.playlists
    where playlists.id = playlist_id and playlists.owner_id = auth.uid()
  )
);

create policy "playlist_items update own"
on public.playlist_items for update
using (
  exists (
    select 1 from public.playlists
    where playlists.id = playlist_id and playlists.owner_id = auth.uid()
  )
);

create policy "playlist_items delete own"
on public.playlist_items for delete
using (
  exists (
    select 1 from public.playlists
    where playlists.id = playlist_id and playlists.owner_id = auth.uid()
  )
);
