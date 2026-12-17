-- Run once in Supabase SQL Editor to enable community discussion replies.
create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id text not null references public.marketplace_records(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists community_comments_post_created_idx on public.community_comments(post_id, created_at);
alter table public.community_comments enable row level security;
revoke all on public.community_comments from anon, authenticated;
grant select, insert on public.community_comments to authenticated;
drop policy if exists community_comments_read_members on public.community_comments;
create policy community_comments_read_members on public.community_comments for select to authenticated using (true);
drop policy if exists community_comments_insert_self on public.community_comments;
create policy community_comments_insert_self on public.community_comments for insert to authenticated
with check (user_id = (select auth.uid()) and exists (select 1 from public.marketplace_records where id = post_id and kind = 'community'));
