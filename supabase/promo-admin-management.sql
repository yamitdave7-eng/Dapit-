-- Allow administrators to manage codes while retaining listing-owner controls.
drop policy if exists promo_codes_owner_insert on public.business_promo_codes;
create policy promo_codes_owner_insert on public.business_promo_codes for insert to authenticated
with check ((select public.is_admin()) or (created_by=(select auth.uid()) and business_id is not null and exists(select 1 from public.marketplace_records r where r.id=business_id and r.kind='business' and r.owner_id=(select auth.uid()))));
drop policy if exists promo_codes_owner_update on public.business_promo_codes;
create policy promo_codes_owner_update on public.business_promo_codes for update to authenticated
using ((select public.is_admin()) or (created_by=(select auth.uid()) and exists(select 1 from public.marketplace_records r where r.id=business_id and r.owner_id=(select auth.uid()))))
with check ((select public.is_admin()) or (created_by=(select auth.uid()) and exists(select 1 from public.marketplace_records r where r.id=business_id and r.owner_id=(select auth.uid()))));
drop policy if exists promo_codes_owner_delete on public.business_promo_codes;
create policy promo_codes_owner_delete on public.business_promo_codes for delete to authenticated
using ((select public.is_admin()) or (created_by=(select auth.uid()) and exists(select 1 from public.marketplace_records r where r.id=business_id and r.owner_id=(select auth.uid()))));

create or replace function public.log_business_registration() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.kind='business' then
    insert into public.platform_activity_log(actor_id,activity_type,business_id,reference_id,summary,metadata)
    values(new.owner_id,'business_registration',new.id,new.id,'Business listing registered',jsonb_build_object('name',new.data->>'name'));
  end if;
  return new;
end; $$;
drop trigger if exists activity_from_business_registration on public.marketplace_records;
create trigger activity_from_business_registration after insert on public.marketplace_records for each row execute function public.log_business_registration();
