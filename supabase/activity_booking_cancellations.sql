alter table public.platform_activity_log drop constraint if exists platform_activity_log_activity_type_check;
alter table public.platform_activity_log add constraint platform_activity_log_activity_type_check
  check(activity_type in ('ad_subscription','payment_refund','payment_status','booking_rsvp','booking_cancelled','event_check_in','promo_redemption','business_registration','expense_recorded'));
create or replace function public.log_dapit_rsvp_cancel() returns trigger language plpgsql security definer set search_path='' as $$
declare v_business_id text;
begin
  if old.interaction_type='rsvp' then
    select case when exists(select 1 from public.marketplace_records b where b.id=r.data->>'businessId' and b.kind='business') then r.data->>'businessId' else null end
    into v_business_id from public.marketplace_records r where r.id=old.record_id and r.kind='event';
    insert into public.platform_activity_log(actor_id,activity_type,business_id,reference_id,summary,metadata)
    select old.user_id,'booking_cancelled',v_business_id,old.record_id,'Event RSVP cancelled',jsonb_build_object('eventId',old.record_id,'title',r.data->>'title') from public.marketplace_records r where r.id=old.record_id and r.kind='event';
  end if;
  return old;
end; $$;
drop trigger if exists activity_from_rsvp_cancel on public.record_interactions;
create trigger activity_from_rsvp_cancel after delete on public.record_interactions for each row execute function public.log_dapit_rsvp_cancel();
