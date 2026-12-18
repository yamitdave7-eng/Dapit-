-- Run once in Supabase to support monthly/yearly demo ad subscriptions.
drop policy if exists business_monetization_owner_read on public.business_monetization;
create policy business_monetization_owner_read on public.business_monetization for select to authenticated
using (owner_id = (select auth.uid()) or (select public.is_admin()));

create table if not exists public.demo_ad_subscriptions (
  business_id text primary key references public.marketplace_records(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  plan text not null check (plan in ('featured', 'spotlight')),
  billing_period text not null check (billing_period in ('monthly', 'yearly')),
  currency text not null check (currency in ('PHP', 'USD')),
  amount numeric(14, 2) not null check (amount >= 0),
  status text not null default 'demo_active' check (status in ('demo_active', 'demo_cancelled')),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create index if not exists demo_ad_subscriptions_owner_idx on public.demo_ad_subscriptions(owner_id, expires_at desc);
alter table public.demo_ad_subscriptions
  add column if not exists display_order integer not null default 0 check (display_order >= 0);
alter table public.demo_ad_subscriptions enable row level security;
revoke all on public.demo_ad_subscriptions from anon, authenticated;
grant select on public.demo_ad_subscriptions to authenticated;

drop policy if exists demo_ad_subscriptions_read_owner_or_admin on public.demo_ad_subscriptions;
create policy demo_ad_subscriptions_read_owner_or_admin on public.demo_ad_subscriptions for select to authenticated
using (owner_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists demo_ad_subscriptions_insert_owner on public.demo_ad_subscriptions;
drop policy if exists demo_ad_subscriptions_update_owner_or_admin on public.demo_ad_subscriptions;

create table if not exists public.demo_ad_payments (
  id uuid primary key default gen_random_uuid(),
  business_id text not null references public.marketplace_records(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  plan text not null check (plan in ('featured', 'spotlight')),
  billing_period text not null check (billing_period in ('monthly', 'yearly')),
  currency text not null check (currency in ('PHP', 'USD')),
  amount numeric(14, 2) not null check (amount >= 0),
  status text not null default 'demo_succeeded' check (status = 'demo_succeeded'),
  provider text not null default 'demo' check (provider = 'demo'),
  reference_code text not null unique,
  paid_at timestamptz not null default now()
);

create index if not exists demo_ad_payments_business_paid_idx on public.demo_ad_payments(business_id, paid_at desc);
create index if not exists demo_ad_payments_owner_paid_idx on public.demo_ad_payments(owner_id, paid_at desc);
alter table public.demo_ad_payments enable row level security;
revoke all on public.demo_ad_payments from anon, authenticated;
grant select on public.demo_ad_payments to authenticated;

drop policy if exists demo_ad_payments_read_owner_or_admin on public.demo_ad_payments;
create policy demo_ad_payments_read_owner_or_admin on public.demo_ad_payments for select to authenticated
using (owner_id = (select auth.uid()) or (select public.is_admin()));

-- A small public projection contains only active placement data, never owner or payment details.
create table if not exists public.business_ad_placements (
  business_id text primary key references public.marketplace_records(id) on delete cascade,
  plan text not null check (plan in ('featured', 'spotlight')),
  expires_at timestamptz not null,
  display_order integer not null default 0 check (display_order >= 0)
);
create index if not exists business_ad_placements_order_idx on public.business_ad_placements(plan, display_order, expires_at);
alter table public.business_ad_placements enable row level security;
revoke all on public.business_ad_placements from anon, authenticated;
grant select on public.business_ad_placements to anon, authenticated;
drop policy if exists business_ad_placements_active_public_read on public.business_ad_placements;
create policy business_ad_placements_active_public_read on public.business_ad_placements
  for select to anon, authenticated using (expires_at > now());

-- Keep the previous read endpoint as an invoker-safe alias during app deployments.
create or replace view public.active_business_ad_placements
with (security_invoker = true, security_barrier = true)
as select business_id, plan, expires_at, display_order from public.business_ad_placements;
revoke all on public.active_business_ad_placements from public, anon, authenticated;
grant select on public.active_business_ad_placements to anon, authenticated;

insert into public.business_ad_placements (business_id, plan, expires_at, display_order)
select s.business_id, s.plan, s.expires_at, s.display_order
from public.demo_ad_subscriptions s
join public.marketplace_records r on r.id = s.business_id and r.kind = 'business'
where s.status = 'demo_active' and s.expires_at > now()
on conflict (business_id) do update set
  plan = excluded.plan, expires_at = excluded.expires_at, display_order = excluded.display_order;

drop function if exists public.complete_demo_ad_checkout(text, text, text, text, timestamptz);
create or replace function public.complete_demo_ad_checkout(
  p_business_id text,
  p_plan text,
  p_billing_period text,
  p_currency text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid;
  v_country text;
  v_settings jsonb;
  v_price_path text[];
  v_amount numeric(14, 2);
  v_expected_expiry timestamptz;
  v_reference text;
  v_subscription public.demo_ad_subscriptions%rowtype;
  v_payment public.demo_ad_payments%rowtype;
begin
  if (select auth.uid()) is null then raise exception 'Sign in to activate a demo ad.'; end if;
  if p_plan not in ('featured', 'spotlight') or p_billing_period not in ('monthly', 'yearly')
    or p_currency not in ('PHP', 'USD') then
    raise exception 'Choose a valid plan and billing period.';
  end if;
  v_expected_expiry := now() + case when p_billing_period = 'yearly' then interval '1 year' else interval '1 month' end;

  select r.owner_id into v_owner_id from public.marketplace_records r
  where r.id = p_business_id and r.kind = 'business';
  if v_owner_id is null then raise exception 'Business listing not found.'; end if;
  if v_owner_id <> (select auth.uid()) and not (select public.is_admin()) then
    raise exception 'You can only manage ads for a business you own.';
  end if;

  select m.country into v_country from public.business_monetization m where m.business_id = p_business_id;
  if (v_country = 'Philippines' and p_currency <> 'PHP') or (v_country = 'United States' and p_currency <> 'USD') or v_country is null then
    raise exception 'The selected currency does not match the business country.';
  end if;
  select s.settings into v_settings from public.admin_revenue_settings s where s.id = true;
  v_price_path := array[
    case when p_billing_period = 'yearly' then 'yearlyAdPrice' else 'monthlyAdPrice' end,
    p_currency,
    p_plan
  ];
  v_amount := coalesce(
    (v_settings #>> v_price_path)::numeric(14, 2),
    case
      when p_currency = 'PHP' and p_billing_period = 'yearly' and p_plan = 'featured' then 5000
      when p_currency = 'PHP' and p_billing_period = 'yearly' and p_plan = 'spotlight' then 15000
      when p_currency = 'USD' and p_billing_period = 'yearly' and p_plan = 'featured' then 100
      when p_currency = 'USD' and p_billing_period = 'yearly' and p_plan = 'spotlight' then 300
      when p_currency = 'PHP' and p_plan = 'featured' then 500
      when p_currency = 'PHP' and p_plan = 'spotlight' then 1500
      when p_currency = 'USD' and p_plan = 'featured' then 10
      else 30
    end
  );

  insert into public.demo_ad_subscriptions (
    business_id, owner_id, plan, billing_period, currency, amount, status,
    started_at, expires_at, updated_at
  ) values (
    p_business_id, v_owner_id, p_plan, p_billing_period, p_currency, v_amount, 'demo_active',
    now(), v_expected_expiry, now()
  )
  on conflict (business_id) do update set
    owner_id = excluded.owner_id,
    plan = excluded.plan,
    billing_period = excluded.billing_period,
    currency = excluded.currency,
    amount = excluded.amount,
    status = 'demo_active',
    started_at = excluded.started_at,
    expires_at = excluded.expires_at,
    updated_at = excluded.updated_at
  returning * into v_subscription;

  v_reference := 'DAPIT-DEMO-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  insert into public.demo_ad_payments (
    business_id, owner_id, plan, billing_period, currency, amount, status, provider, reference_code
  ) values (
    p_business_id, v_owner_id, p_plan, p_billing_period, p_currency, v_amount, 'demo_succeeded', 'demo', v_reference
  ) returning * into v_payment;

  insert into public.business_ad_placements (business_id, plan, expires_at, display_order)
  values (p_business_id, p_plan, v_expected_expiry, v_subscription.display_order)
  on conflict (business_id) do update set
    plan = excluded.plan, expires_at = excluded.expires_at, display_order = excluded.display_order;

  return jsonb_build_object(
    'subscription', to_jsonb(v_subscription),
    'payment', jsonb_build_object(
      'id', v_payment.id,
      'reference_code', v_payment.reference_code,
      'amount', v_payment.amount,
      'currency', v_payment.currency,
      'status', v_payment.status,
      'paid_at', v_payment.paid_at
    )
  );
end;
$$;

create or replace function public.admin_manage_demo_ad_subscription(
  p_business_id text,
  p_status text,
  p_display_order integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_expires_at timestamptz;
begin
  if (select auth.uid()) is null or not (select public.is_admin()) then raise exception 'Administrator access required.'; end if;
  if p_status not in ('demo_active', 'demo_cancelled') or p_display_order < 0 or p_display_order > 100000 then
    raise exception 'Choose a valid subscription status and display order.';
  end if;
  update public.demo_ad_subscriptions
  set status = p_status, display_order = p_display_order, updated_at = now()
  where business_id = p_business_id;
  if not found then raise exception 'Ad subscription not found.'; end if;
  select s.plan, s.expires_at into v_plan, v_expires_at
  from public.demo_ad_subscriptions s where s.business_id = p_business_id;
  if p_status = 'demo_active' and v_expires_at > now() then
    insert into public.business_ad_placements (business_id, plan, expires_at, display_order)
    values (p_business_id, v_plan, v_expires_at, p_display_order)
    on conflict (business_id) do update set
      plan = excluded.plan, expires_at = excluded.expires_at, display_order = excluded.display_order;
  else
    delete from public.business_ad_placements where business_id = p_business_id;
  end if;
end;
$$;

revoke all on function public.complete_demo_ad_checkout(text, text, text, text) from public, anon;
grant execute on function public.complete_demo_ad_checkout(text, text, text, text) to authenticated;
revoke all on function public.admin_manage_demo_ad_subscription(text, text, integer) from public, anon;
grant execute on function public.admin_manage_demo_ad_subscription(text, text, integer) to authenticated;
