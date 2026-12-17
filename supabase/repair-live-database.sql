-- DAPIT live database repair. Additive and safe to run more than once.
-- Fixes missing feature tables, missing interaction read grant, and JSON path type errors.
begin;

-- The API selects interaction rows through PostgREST. RLS below the grant keeps
-- signed-in users limited to their own rows.
grant select on public.record_interactions to authenticated;

-- Social connections and admin sign-in history.
-- Profiles contain public member fields only; email remains in auth.users.
drop policy if exists profile_read_self_or_admin on public.profiles;
create policy profile_read_self_or_admin on public.profiles for select to authenticated using (true);

create table if not exists public.social_connections (
  actor_id uuid not null references public.profiles(id) on delete cascade,
  target_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('follow', 'friend')),
  status text not null check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (actor_id, target_id, kind),
  check (actor_id <> target_id)
);
create index if not exists social_connections_target_idx on public.social_connections(target_id, kind, status);
alter table public.social_connections enable row level security;
grant select, insert, update, delete on public.social_connections to authenticated;
drop policy if exists social_connections_read_participant_or_admin on public.social_connections;
create policy social_connections_read_participant_or_admin on public.social_connections for select to authenticated
using (actor_id = (select auth.uid()) or target_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists social_connections_insert_actor on public.social_connections;
create policy social_connections_insert_actor on public.social_connections for insert to authenticated
with check (actor_id = (select auth.uid()) and actor_id <> target_id);
drop policy if exists social_connections_update_target on public.social_connections;
create policy social_connections_update_target on public.social_connections for update to authenticated
using (target_id = (select auth.uid()) and kind = 'friend' and status = 'pending')
with check (target_id = (select auth.uid()) and kind = 'friend' and status = 'accepted');
drop policy if exists social_connections_delete_participant on public.social_connections;
create policy social_connections_delete_participant on public.social_connections for delete to authenticated
using ((actor_id = (select auth.uid()) or target_id = (select auth.uid())) and (kind = 'follow' or kind = 'friend'));

create table if not exists public.login_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);
create index if not exists login_history_created_at_idx on public.login_history(created_at desc);
alter table public.login_history enable row level security;
grant select, insert on public.login_history to authenticated;
grant usage, select on sequence public.login_history_id_seq to authenticated;
drop policy if exists login_history_insert_self on public.login_history;
create policy login_history_insert_self on public.login_history for insert to authenticated
with check (user_id = (select auth.uid()) and lower(email) = lower(coalesce((select auth.jwt() ->> 'email'), '')));
drop policy if exists login_history_admin_read on public.login_history;
create policy login_history_admin_read on public.login_history for select to authenticated
using ((select public.is_admin()));

-- Private direct messages.
create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender_id <> recipient_id)
);
create index if not exists direct_messages_sender_created_idx on public.direct_messages(sender_id, created_at desc);
create index if not exists direct_messages_recipient_created_idx on public.direct_messages(recipient_id, created_at desc);
alter table public.direct_messages enable row level security;
revoke all on public.direct_messages from anon, authenticated;
grant select, insert on public.direct_messages to authenticated;
grant update (read_at) on public.direct_messages to authenticated;
drop policy if exists direct_messages_read_participant on public.direct_messages;
create policy direct_messages_read_participant on public.direct_messages for select to authenticated
using (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()));
drop policy if exists direct_messages_insert_sender on public.direct_messages;
create policy direct_messages_insert_sender on public.direct_messages for insert to authenticated
with check (sender_id = (select auth.uid()) and sender_id <> recipient_id and exists (select 1 from public.profiles where id = recipient_id));
drop policy if exists direct_messages_mark_read_recipient on public.direct_messages;
create policy direct_messages_mark_read_recipient on public.direct_messages for update to authenticated
using (recipient_id = (select auth.uid()))
with check (recipient_id = (select auth.uid()) and read_at is not null);

-- Community replies.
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

-- PostgreSQL expects a text[] path for jsonb_set, not a text path.
create or replace function public.update_record_interaction_count()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare target_id text; target_type text; delta integer;
begin
  if tg_op = 'DELETE' then target_id := old.record_id; target_type := old.interaction_type; delta := -1;
  else target_id := new.record_id; target_type := new.interaction_type; delta := 1; end if;
  update public.marketplace_records
    set data = jsonb_set(
      data,
      case when target_type = 'rsvp' then '{rsvpCount}'::text[] else '{likes}'::text[] end,
      to_jsonb(greatest(0, coalesce((data ->> case when target_type = 'rsvp' then 'rsvpCount' else 'likes' end)::integer, 0) + delta)),
      true
    ), updated_at = now()
    where id = target_id;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create or replace function public.update_job_applicant_count()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.marketplace_records
    set data = jsonb_set(data, '{applicantsCount}'::text[], to_jsonb(coalesce((data ->> 'applicantsCount')::integer, 0) + 1), true), updated_at = now()
    where id = new.job_id;
  return new;
end;
$$;

commit;
