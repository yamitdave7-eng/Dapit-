-- Enable live delivery for private DAPIT direct-message conversations.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'direct_messages'
  ) then
    execute 'alter publication supabase_realtime add table public.direct_messages';
  end if;
end;
$$;

-- Private typing presence is limited to the two authenticated profiles in a
-- DAPIT DM topic: dapit-dm:<uuid>:<uuid>.
drop policy if exists dapit_dm_presence_receive on realtime.messages;
create policy dapit_dm_presence_receive
on realtime.messages
for select to authenticated
using (
  extension = 'presence'
  and realtime.topic() ~ '^dapit-dm:[0-9a-fA-F-]{36}:[0-9a-fA-F-]{36}$'
  and (select auth.uid())::text in (
    split_part((select realtime.topic()), ':', 2),
    split_part((select realtime.topic()), ':', 3)
  )
  and exists (
    select 1 from public.profiles p
    where p.id::text = case
      when split_part((select realtime.topic()), ':', 2) = (select auth.uid())::text
        then split_part((select realtime.topic()), ':', 3)
      else split_part((select realtime.topic()), ':', 2)
    end
  )
);

drop policy if exists dapit_dm_presence_track on realtime.messages;
create policy dapit_dm_presence_track
on realtime.messages
for insert to authenticated
with check (
  extension = 'presence'
  and realtime.topic() ~ '^dapit-dm:[0-9a-fA-F-]{36}:[0-9a-fA-F-]{36}$'
  and (select auth.uid())::text in (
    split_part((select realtime.topic()), ':', 2),
    split_part((select realtime.topic()), ':', 3)
  )
  and exists (
    select 1 from public.profiles p
    where p.id::text = case
      when split_part((select realtime.topic()), ':', 2) = (select auth.uid())::text
        then split_part((select realtime.topic()), ':', 3)
      else split_part((select realtime.topic()), ':', 2)
    end
  )
);
