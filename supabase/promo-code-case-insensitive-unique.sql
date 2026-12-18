create unique index if not exists business_promo_codes_code_ci_idx
on public.business_promo_codes (lower(code));
