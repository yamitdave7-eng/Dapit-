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
alter table public.demo_ad_subscriptions enable row level security;
revoke all on public.demo_ad_subscriptions from anon, authenticated;
grant select, insert, update on public.demo_ad_subscriptions to authenticated;

drop policy if exists demo_ad_subscriptions_read_owner_or_admin on public.demo_ad_subscriptions;
create policy demo_ad_subscriptions_read_owner_or_admin on public.demo_ad_subscriptions for select to authenticated
using (owner_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists demo_ad_subscriptions_insert_owner on public.demo_ad_subscriptions;
create policy demo_ad_subscriptions_insert_owner on public.demo_ad_subscriptions for insert to authenticated
with check (
  (owner_id = (select auth.uid())
    and exists (select 1 from public.business_monetization m where m.business_id = demo_ad_subscriptions.business_id and m.owner_id = (select auth.uid())))
  or (select public.is_admin())
);
drop policy if exists demo_ad_subscriptions_update_owner_or_admin on public.demo_ad_subscriptions;
create policy demo_ad_subscriptions_update_owner_or_admin on public.demo_ad_subscriptions for update to authenticated
using (owner_id = (select auth.uid()) or (select public.is_admin()))
with check (owner_id = (select auth.uid()) or (select public.is_admin()));
