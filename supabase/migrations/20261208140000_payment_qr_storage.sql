-- Payment QR storage for Harn-Tang.
--
-- Adds the `profiles.payment_qr_url` column (already used by the app),
-- a public `payment-qrs` Storage bucket for uploaded QR images, and the
-- RPC definition that persists the URL together with the rest of the
-- payment profile.
--
-- Safe to run more than once.

-- ---------------------------------------------------------------------------
-- 1) Profile column
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists payment_qr_url text;

-- ---------------------------------------------------------------------------
-- 2) Storage bucket: public read, server-side uploads only.
--
-- The browser never receives a Supabase key. Uploads and deletes go through
-- the Next.js API, which holds the anon key server-side, so the write
-- policies below are limited to the `anon` role and this bucket.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment-qrs',
  'payment-qrs',
  true,
  5242880, -- 5 MB
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "payment_qrs_public_read" on storage.objects;
create policy "payment_qrs_public_read"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'payment-qrs');

drop policy if exists "payment_qrs_server_insert" on storage.objects;
create policy "payment_qrs_server_insert"
  on storage.objects
  for insert
  to anon
  with check (bucket_id = 'payment-qrs');

drop policy if exists "payment_qrs_server_delete" on storage.objects;
create policy "payment_qrs_server_delete"
  on storage.objects
  for delete
  to anon
  using (bucket_id = 'payment-qrs');

-- ---------------------------------------------------------------------------
-- 3) Persist the payment profile (including the QR URL).
--
-- `ht_get_state` already returns the full profiles row for members, so the
-- QR URL reaches both the owner and their debtors without extra RPCs.
-- ---------------------------------------------------------------------------
create or replace function public.ht_update_profile(
  p_token text,
  p_id text,
  p_name text,
  p_promptpay text,
  p_bank_id text,
  p_bank_name text,
  p_account_number text,
  p_account_name text,
  p_payment_qr_url text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_profile public.profiles;
begin
  if not app_private.ht_ok(p_token) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  update public.profiles
  set name = coalesce(nullif(trim(p_name), ''), name),
      promptpay = nullif(trim(coalesce(p_promptpay, '')), ''),
      bank_id = nullif(trim(coalesce(p_bank_id, '')), ''),
      bank_name = nullif(trim(coalesce(p_bank_name, '')), ''),
      account_number = nullif(trim(coalesce(p_account_number, '')), ''),
      account_name = nullif(trim(coalesce(p_account_name, '')), ''),
      payment_qr_url = nullif(trim(coalesce(p_payment_qr_url, '')), ''),
      updated_at = now()
  where id = p_id
  returning * into v_profile;

  if not found then
    raise exception 'unknown profile' using errcode = '22023';
  end if;

  return to_jsonb(v_profile);
end;
$function$;
