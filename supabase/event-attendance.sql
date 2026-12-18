-- Host-only event registration list and check-in tracking.
-- Safe to apply more than once. RLS is the database-level access boundary.

create table if not exists public.event_attendance (
  event_id text not null references public.marketplace_records(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  checked_in_by uuid not null references public.profiles(id) on delete restrict,
  checked_in_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create index if not exists event_attendance_event_checked_in_idx
  on public.event_attendance (event_id, checked_in_at desc);
create index if not exists event_attendance_user_idx
  on public.event_attendance (user_id);
create index if not exists event_attendance_checked_in_by_idx
  on public.event_attendance (checked_in_by);

alter table public.event_attendance enable row level security;
revoke all on public.event_attendance from anon, authenticated;
grant select, insert, delete on public.event_attendance to authenticated;

drop policy if exists event_attendance_read_self_or_host on public.event_attendance;
create policy event_attendance_read_self_or_host on public.event_attendance
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.is_admin())
    or exists (
      select 1 from public.marketplace_records r
      where r.id = event_id and r.kind = 'event' and r.owner_id = (select auth.uid())
    )
  );

drop policy if exists event_attendance_insert_host on public.event_attendance;
create policy event_attendance_insert_host on public.event_attendance
  for insert to authenticated
  with check (
    checked_in_by = (select auth.uid())
    and (
      (select public.is_admin())
      or exists (
        select 1 from public.marketplace_records r
        where r.id = event_id and r.kind = 'event' and r.owner_id = (select auth.uid())
      )
    )
    and exists (
      select 1 from public.record_interactions i
      where i.record_id = event_id and i.interaction_type = 'rsvp' and i.user_id = event_attendance.user_id
    )
  );

drop policy if exists event_attendance_delete_host on public.event_attendance;
create policy event_attendance_delete_host on public.event_attendance
  for delete to authenticated
  using (
    (select public.is_admin())
    or exists (
      select 1 from public.marketplace_records r
      where r.id = event_id and r.kind = 'event' and r.owner_id = (select auth.uid())
    )
  );

-- Members see their own RSVP; event hosts and admins can see registrations for
-- events they manage, without exposing attendee identity across other events.
drop policy if exists interactions_public_read on public.record_interactions;
drop policy if exists interactions_read_self_or_event_host on public.record_interactions;
create policy interactions_read_self_or_event_host on public.record_interactions
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.is_admin())
    or (
      interaction_type = 'rsvp'
      and exists (
        select 1 from public.marketplace_records r
        where r.id = record_id and r.kind = 'event' and r.owner_id = (select auth.uid())
      )
    )
  );
