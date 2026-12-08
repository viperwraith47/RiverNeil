-- Phase 3: followed artist channels.
-- Users follow channels; rows are private to their owner.

create table public.followed_channels (
  user_id uuid not null references public.users (id) on delete cascade,
  channel_id text not null,
  channel_title text not null,
  channel_thumb text not null default '',
  created_at timestamptz not null default now(),
  constraint followed_channels_user_channel_unique unique (user_id, channel_id)
);

create index followed_channels_user_id_idx on public.followed_channels (user_id);

alter table public.followed_channels enable row level security;

create policy "followed_channels select own"
on public.followed_channels for select
using (auth.uid() = user_id);

create policy "followed_channels insert own"
on public.followed_channels for insert
with check (auth.uid() = user_id);

create policy "followed_channels delete own"
on public.followed_channels for delete
using (auth.uid() = user_id);
