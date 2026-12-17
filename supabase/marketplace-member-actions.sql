-- Marketplace accounts can browse and participate without being classified
-- only as employees or employers. Job applications are available to every
-- signed-in account with a DAPIT profile.
create or replace function public.prepare_application()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare current_name text; current_email text; job_record jsonb;
begin
  select display_name into current_name
    from public.profiles where id = new.applicant_id;
  if current_name is null then raise exception 'A marketplace profile is required to apply'; end if;
  select data into job_record from public.marketplace_records where id = new.job_id and kind = 'job';
  if job_record is null then raise exception 'Choose an active job listing'; end if;
  select email into current_email from auth.users where id = new.applicant_id;
  new.data := new.data || jsonb_build_object(
    'applicantName', coalesce(current_name, 'DAPIT member'),
    'applicantEmail', coalesce(current_email, ''),
    'jobId', new.job_id,
    'jobTitle', job_record ->> 'title',
    'businessId', job_record ->> 'businessId',
    'businessName', job_record ->> 'businessName'
  );
  return new;
end;
$$;
