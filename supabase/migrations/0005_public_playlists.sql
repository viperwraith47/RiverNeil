-- F12 fix: make playlists shareable.
-- Owners can mark a playlist public; public playlists (and their items) are
-- readable by anyone, including anonymous visitors opening a share link.

alter table public.playlists
add column is_public boolean not null default false;

create index playlists_owner_public_idx
on public.playlists (owner_id, is_public);

-- Allow anyone to read public playlists; owners always read their own.
drop policy "playlists select own" on public.playlists;

create policy "playlists select own or public"
on public.playlists for select
using (auth.uid() = owner_id or is_public);

drop policy "playlist_items select own" on public.playlist_items;

create policy "playlist_items select own or public"
on public.playlist_items for select
using (
  exists (
    select 1 from public.playlists
    where playlists.id = playlist_id
      and (playlists.owner_id = auth.uid() or playlists.is_public)
  )
);
