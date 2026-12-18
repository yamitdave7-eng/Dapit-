-- DAPIT promo referrals and financial activity. Demo ad payments remain explicitly demo-only.
create table if not exists public.business_promo_codes (
  id uuid primary key default gen_random_uuid(),
  business_id text references public.marketplace_records(id) on delete cascade,
  code text not null unique,
  discount_percent numeric(5,2) not null check (discount_percent > 0 and discount_percent <= 100),
  active boolean not null default true,
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint business_promo_codes_expiry_check check (expires_at is null or expires_at > starts_at)
);
create index if not exists business_promo_codes_business_idx on public.business_promo_codes(business_id, active, starts_at, expires_at);
create unique index if not exists business_promo_codes_code_ci_idx on public.business_promo_codes(lower(code));
alter table public.business_promo_codes enable row level security;
revoke all on public.business_promo_codes from anon, authenticated;
grant select on public.business_promo_codes to anon, authenticated;
drop policy if exists promo_codes_public_active_read on public.business_promo_codes;
create policy promo_codes_public_active_read on public.business_promo_codes for select to anon, authenticated
using (active and starts_at <= now() and (expires_at is null or expires_at > now()));
drop policy if exists promo_codes_owner_or_admin_read on public.business_promo_codes;
create policy promo_codes_owner_or_admin_read on public.business_promo_codes for select to authenticated using (
  (select public.is_admin()) or exists (select 1 from public.marketplace_records r where r.id = business_id and r.owner_id = (select auth.uid()))
);
grant insert, update, delete on public.business_promo_codes to authenticated;
drop policy if exists promo_codes_owner_insert on public.business_promo_codes;
create policy promo_codes_owner_insert on public.business_promo_codes for insert to authenticated
with check (created_by = (select auth.uid()) and business_id is not null and exists (
  select 1 from public.marketplace_records r where r.id = business_id and r.kind = 'business' and r.owner_id = (select auth.uid())
));
drop policy if exists promo_codes_owner_update on public.business_promo_codes;
create policy promo_codes_owner_update on public.business_promo_codes for update to authenticated
using (created_by = (select auth.uid()) and exists (select 1 from public.marketplace_records r where r.id = business_id and r.owner_id = (select auth.uid())))
with check (created_by = (select auth.uid()) and exists (select 1 from public.marketplace_records r where r.id = business_id and r.owner_id = (select auth.uid())));
drop policy if exists promo_codes_owner_delete on public.business_promo_codes;
create policy promo_codes_owner_delete on public.business_promo_codes for delete to authenticated
using (created_by = (select auth.uid()) and exists (select 1 from public.marketplace_records r where r.id = business_id and r.owner_id = (select auth.uid())));

create table if not exists public.promo_code_redemptions (
  id uuid primary key default gen_random_uuid(),
  promo_code_id uuid not null references public.business_promo_codes(id) on delete restrict,
  business_id text references public.marketplace_records(id) on delete set null,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  unique (promo_code_id, customer_id)
);
create index if not exists promo_redemptions_business_time_idx on public.promo_code_redemptions(business_id, redeemed_at desc);
alter table public.promo_code_redemptions enable row level security;
revoke all on public.promo_code_redemptions from anon, authenticated;
grant select on public.promo_code_redemptions to authenticated;
drop policy if exists promo_redemptions_customer_or_business_read on public.promo_code_redemptions;
create policy promo_redemptions_customer_or_business_read on public.promo_code_redemptions for select to authenticated using (
  customer_id = (select auth.uid()) or (select public.is_admin()) or exists (
    select 1 from public.marketplace_records r where r.id = business_id and r.owner_id = (select auth.uid())
  )
);

create table if not exists public.platform_activity_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  activity_type text not null check (activity_type in ('ad_subscription','payment_refund','booking_rsvp','promo_redemption','business_registration','expense_recorded')),
  business_id text references public.marketplace_records(id) on delete set null,
  reference_id text,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists platform_activity_log_created_idx on public.platform_activity_log(created_at desc);
create index if not exists platform_activity_log_business_idx on public.platform_activity_log(business_id, created_at desc);
alter table public.platform_activity_log enable row level security;
revoke all on public.platform_activity_log from anon, authenticated;
grant select on public.platform_activity_log to authenticated;
drop policy if exists platform_activity_admin_read on public.platform_activity_log;
create policy platform_activity_admin_read on public.platform_activity_log for select to authenticated using ((select public.is_admin()));

create table if not exists public.platform_operating_expenses (
  id uuid primary key default gen_random_uuid(),
  description text not null check (char_length(description) between 2 and 240),
  amount numeric(14,2) not null check (amount > 0),
  currency text not null check (currency in ('PHP','USD')),
  expense_date date not null default current_date,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);
create index if not exists platform_expenses_date_idx on public.platform_operating_expenses(expense_date desc);
alter table public.platform_operating_expenses enable row level security;
revoke all on public.platform_operating_expenses from anon, authenticated;
grant select, insert on public.platform_operating_expenses to authenticated;
drop policy if exists platform_expenses_admin_select on public.platform_operating_expenses;
create policy platform_expenses_admin_select on public.platform_operating_expenses for select to authenticated using ((select public.is_admin()));
drop policy if exists platform_expenses_admin_insert on public.platform_operating_expenses;
create policy platform_expenses_admin_insert on public.platform_operating_expenses for insert to authenticated with check (created_by = (select auth.uid()) and (select public.is_admin()));

-- Sample codes are real platform-level referral codes (no business association).
insert into public.business_promo_codes(code, discount_percent, business_id, created_by)
values ('AhaDAPIT',5,null,null), ('DAp8',3,null,null), ('DiriDapita',2,null,null)
on conflict (code) do nothing;

alter table public.demo_ad_payments drop constraint if exists demo_ad_payments_status_check;
alter table public.demo_ad_payments add constraint demo_ad_payments_status_check check (status in ('demo_succeeded','demo_pending','demo_refunded'));
alter table public.demo_ad_payments add column if not exists refunded_at timestamptz;

create or replace function public.redeem_business_promo(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_promo public.business_promo_codes%rowtype; v_id uuid;
begin
  if v_uid is null then raise exception 'Sign in to redeem a promo code.'; end if;
  if not exists (select 1 from public.profiles p where p.id=v_uid and p.role in ('student','resident')) then raise exception 'Customer accounts can redeem promo codes.'; end if;
  select * into v_promo from public.business_promo_codes c where lower(c.code)=lower(trim(p_code)) and c.active and c.starts_at<=now() and (c.expires_at is null or c.expires_at>now()) for share;
  if not found then raise exception 'This promo code is no longer available.'; end if;
  insert into public.promo_code_redemptions(promo_code_id,business_id,customer_id) values(v_promo.id,v_promo.business_id,v_uid)
  on conflict (promo_code_id,customer_id) do nothing returning id into v_id;
  if v_id is null then raise exception 'You already redeemed this code.'; end if;
  insert into public.platform_activity_log(actor_id,activity_type,business_id,reference_id,summary,metadata)
  values(v_uid,'promo_redemption',v_promo.business_id,v_id::text,'Promo code referred a customer',jsonb_build_object('code',v_promo.code,'discount_percent',v_promo.discount_percent));
  return jsonb_build_object('id',v_id,'code',v_promo.code,'discountPercent',v_promo.discount_percent,'businessId',v_promo.business_id,'redeemedAt',now());
end; $$;
revoke all on function public.redeem_business_promo(text) from public, anon;
grant execute on function public.redeem_business_promo(text) to authenticated;

create or replace function public.admin_set_demo_payment_status(p_payment_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or not (select public.is_admin()) then raise exception 'Administrator access required.'; end if;
  if p_status not in ('demo_pending','demo_succeeded','demo_refunded') then raise exception 'Choose a valid demo payment status.'; end if;
  update public.demo_ad_payments set status=p_status, refunded_at=case when p_status='demo_refunded' then now() else null end where id=p_payment_id;
  if not found then raise exception 'Demo payment not found.'; end if;
end; $$;
revoke all on function public.admin_set_demo_payment_status(uuid,text) from public, anon;
grant execute on function public.admin_set_demo_payment_status(uuid,text) to authenticated;

create or replace function public.log_dapit_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if TG_TABLE_NAME='demo_ad_payments' and TG_OP='INSERT' then
    insert into public.platform_activity_log(actor_id,activity_type,business_id,reference_id,summary,metadata)
    values(new.owner_id,'ad_subscription',new.business_id,new.reference_code,'Demo ad subscription recorded',jsonb_build_object('amount',new.amount,'currency',new.currency,'plan',new.plan,'status',new.status));
  elsif TG_TABLE_NAME='demo_ad_payments' and TG_OP='UPDATE' and new.status='demo_refunded' and old.status is distinct from new.status then
    insert into public.platform_activity_log(actor_id,activity_type,business_id,reference_id,summary,metadata)
    values(new.owner_id,'payment_refund',new.business_id,new.reference_code,'Demo payment marked refunded',jsonb_build_object('amount',new.amount,'currency',new.currency));
  elsif TG_TABLE_NAME='record_interactions' and TG_OP='INSERT' and new.interaction_type='rsvp' then
    insert into public.platform_activity_log(actor_id,activity_type,business_id,reference_id,summary,metadata)
    select new.user_id, 'booking_rsvp', null, new.record_id, 'Event RSVP recorded', jsonb_build_object('eventId',new.record_id,'title',r.data->>'title')
    from public.marketplace_records r where r.id=new.record_id and r.kind='event';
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
drop trigger if exists activity_from_expense on public.platform_operating_expenses;
create trigger activity_from_expense after insert on public.platform_operating_expenses for each row execute function public.log_dapit_activity();
