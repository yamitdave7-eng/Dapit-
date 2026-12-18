-- Business owners can review activity tied to events hosted by their own listings.
alter table public.platform_activity_log drop constraint if exists platform_activity_log_activity_type_check;
alter table public.platform_activity_log add constraint platform_activity_log_activity_type_check
  check(activity_type in ('ad_subscription','payment_refund','payment_status','booking_rsvp','event_check_in','promo_redemption','business_registration','expense_recorded'));
drop policy if exists platform_activity_business_read on public.platform_activity_log;
create policy platform_activity_business_read on public.platform_activity_log for select to authenticated using (
  exists(select 1 from public.marketplace_records r where r.id=business_id and r.kind='business' and r.owner_id=(select auth.uid()))
);

create or replace function public.log_dapit_activity() returns trigger language plpgsql security definer set search_path='' as $$
declare v_business_id text;
begin
  if TG_TABLE_NAME='demo_ad_payments' and TG_OP='INSERT' then
    insert into public.platform_activity_log(actor_id,activity_type,business_id,reference_id,summary,metadata)
    values(new.owner_id,'ad_subscription',new.business_id,new.reference_code,'Demo ad subscription recorded',jsonb_build_object('amount',new.amount,'currency',new.currency,'plan',new.plan,'status',new.status));
  elsif TG_TABLE_NAME='demo_ad_payments' and TG_OP='UPDATE' and new.status is distinct from old.status then
    insert into public.platform_activity_log(actor_id,activity_type,business_id,reference_id,summary,metadata)
    values(new.owner_id,case when new.status='demo_refunded' then 'payment_refund' else 'payment_status' end,new.business_id,new.reference_code,'Demo payment status updated',jsonb_build_object('amount',new.amount,'currency',new.currency,'status',new.status));
  elsif TG_TABLE_NAME='record_interactions' and TG_OP='INSERT' and new.interaction_type='rsvp' then
    select case when exists(select 1 from public.marketplace_records b where b.id=r.data->>'businessId' and b.kind='business') then r.data->>'businessId' else null end
      into v_business_id from public.marketplace_records r where r.id=new.record_id and r.kind='event';
    insert into public.platform_activity_log(actor_id,activity_type,business_id,reference_id,summary,metadata)
    select new.user_id,'booking_rsvp',v_business_id,new.record_id,'Event RSVP recorded',jsonb_build_object('eventId',new.record_id,'title',r.data->>'title') from public.marketplace_records r where r.id=new.record_id and r.kind='event';
  elsif TG_TABLE_NAME='event_attendance' and TG_OP='INSERT' then
    select case when exists(select 1 from public.marketplace_records b where b.id=r.data->>'businessId' and b.kind='business') then r.data->>'businessId' else null end
      into v_business_id from public.marketplace_records r where r.id=new.event_id and r.kind='event';
    insert into public.platform_activity_log(actor_id,activity_type,business_id,reference_id,summary,metadata)
    values(new.checked_in_by,'event_check_in',v_business_id,new.event_id,'Event attendee checked in',jsonb_build_object('eventId',new.event_id,'attendeeId',new.user_id));
  elsif TG_TABLE_NAME='platform_operating_expenses' and TG_OP='INSERT' then
    insert into public.platform_activity_log(actor_id,activity_type,reference_id,summary,metadata)
    values(new.created_by,'expense_recorded',new.id::text,'Operating expense recorded',jsonb_build_object('amount',new.amount,'currency',new.currency,'description',new.description));
  end if;
  return new;
end; $$;
drop trigger if exists activity_from_demo_ad_payment on public.demo_ad_payments;
create trigger activity_from_demo_ad_payment after insert or update of status on public.demo_ad_payments for each row execute function public.log_dapit_activity();
drop trigger if exists activity_from_rsvp on public.record_interactions;
create trigger activity_from_rsvp after insert on public.record_interactions for each row execute function public.log_dapit_activity();
drop trigger if exists activity_from_event_checkin on public.event_attendance;
create trigger activity_from_event_checkin after insert on public.event_attendance for each row execute function public.log_dapit_activity();
drop trigger if exists activity_from_expense on public.platform_operating_expenses;
create trigger activity_from_expense after insert on public.platform_operating_expenses for each row execute function public.log_dapit_activity();
