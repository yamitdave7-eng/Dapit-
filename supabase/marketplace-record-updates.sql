-- Allow authenticated owners/admins to edit their own marketplace record data.
-- Row-level security remains enforced by the existing records_owner_update policy.
grant update (data, updated_at) on public.marketplace_records to authenticated;
