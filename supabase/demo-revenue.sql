-- Run once in the Supabase SQL Editor to enable private demo booking/ad estimates.
create table if not exists public.business_monetization (
  business_id text primary key references public.marketplace_records(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  country text not null check (country in ('Philippines', 'United States')),
  operating_tier text not null check (operating_tier in ('small', 'medium', 'large')),
  ad_plan text not null default 'none' check (ad_plan in ('none', 'featured', 'spotlight')),
  created_at timestamptz not null default now()
);
alter table public.business_monetization enable row level security;
revoke all on public.business_monetization from anon, authenticated;
grant insert (business_id, owner_id, country, operating_tier, ad_plan) on public.business_monetization to authenticated;
grant select on public.business_monetization to authenticated;

drop policy if exists business_monetization_admin_read on public.business_monetization;
create policy business_monetization_admin_read on public.business_monetization for select to authenticated
using ((select public.is_admin()));
drop policy if exists business_monetization_owner_insert on public.business_monetization;
create policy business_monetization_owner_insert on public.business_monetization for insert to authenticated
with check (
  owner_id = (select auth.uid())
  and exists (select 1 from public.marketplace_records r where r.id = business_id and r.kind = 'business' and r.owner_id = (select auth.uid()))
);

create table if not exists public.admin_revenue_settings (
  id boolean primary key default true check (id = true),
  settings jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.admin_revenue_settings enable row level security;
revoke all on public.admin_revenue_settings from anon, authenticated;
grant select, insert, update on public.admin_revenue_settings to authenticated;

drop policy if exists admin_revenue_settings_admin_all on public.admin_revenue_settings;
create policy admin_revenue_settings_admin_all on public.admin_revenue_settings for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));
