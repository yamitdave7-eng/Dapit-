-- Run once in the Supabase SQL Editor to enable signed-in app reviews and feedback.
create table if not exists public.app_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  message text not null check (char_length(message) between 1 and 1500),
  created_at timestamptz not null default now()
);

create index if not exists app_feedback_created_at_idx on public.app_feedback(created_at desc);
alter table public.app_feedback enable row level security;
revoke all on public.app_feedback from anon, authenticated;
grant insert (user_id, rating, message) on public.app_feedback to authenticated;
grant select on public.app_feedback to authenticated;

drop policy if exists app_feedback_insert_own on public.app_feedback;
create policy app_feedback_insert_own on public.app_feedback for insert to authenticated
with check (user_id = (select auth.uid()));
drop policy if exists app_feedback_admin_read on public.app_feedback;
create policy app_feedback_admin_read on public.app_feedback for select to authenticated
using ((select public.is_admin()));
