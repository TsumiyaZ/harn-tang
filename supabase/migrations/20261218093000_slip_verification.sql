-- Hybrid Bank Slip Verification (jsQR + CheckSlips + Vision AI fallback)
-- Safe to run more than once.

-- ---------------------------------------------------------------------------
-- 1) Slip verifications audit & anti-duplicate table
-- ---------------------------------------------------------------------------
create table if not exists public.slip_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.profiles(id) on delete cascade,
  counterparty_id text not null references public.profiles(id) on delete cascade,
  slip_url text,
  slip_qr_hash text,
  trans_ref text,
  amount numeric(12, 2),
  expected_amount numeric(12, 2),
  sender_name text,
  receiver_name text,
  receiver_account text,
  transaction_date text,
  verification_method text not null check (verification_method in ('checkslips', 'vision_ai')),
  status text not null check (status in ('verified', 'warning')),
  checkslips_id text,
  created_at timestamptz not null default now()
);

alter table public.slip_verifications enable row level security;

create unique index if not exists uq_slip_verifications_qr_hash
  on public.slip_verifications (slip_qr_hash)
  where slip_qr_hash is not null;

create unique index if not exists uq_slip_verifications_trans_ref
  on public.slip_verifications (trans_ref)
  where trans_ref is not null;

create index if not exists idx_slip_verifications_user_created
  on public.slip_verifications (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 2) Link ledger_entries to slip_verifications + expose verification_method
-- ---------------------------------------------------------------------------
alter table public.ledger_entries
  add column if not exists slip_verification_id uuid references public.slip_verifications(id) on delete set null,
  add column if not exists verification_method text;

create index if not exists idx_ledger_entries_slip_verification_id
  on public.ledger_entries (slip_verification_id)
  where slip_verification_id is not null;

-- ---------------------------------------------------------------------------
-- 3) Duplicate-check RPC (used at Step 0 for qr_hash and Steps 1/2 for trans_ref)
-- ---------------------------------------------------------------------------
create or replace function public.ht_check_slip_duplicate(
  p_token text,
  p_qr_hash text default null,
  p_trans_ref text default null
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_qr text;
  v_ref text;
begin
  if not app_private.ht_ok(p_token) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  v_qr := nullif(trim(coalesce(p_qr_hash, '')), '');
  v_ref := nullif(trim(coalesce(p_trans_ref, '')), '');

  if v_qr is not null and exists (
    select 1 from public.slip_verifications sv
    where sv.slip_qr_hash = v_qr
  ) then
    return jsonb_build_object('is_duplicate', true, 'reason', 'qr_hash');
  end if;

  if v_ref is not null and exists (
    select 1 from public.slip_verifications sv
    where sv.trans_ref = v_ref
  ) then
    return jsonb_build_object('is_duplicate', true, 'reason', 'trans_ref');
  end if;

  return jsonb_build_object('is_duplicate', false, 'reason', null);
end;
$function$;

-- ---------------------------------------------------------------------------
-- 4) Update ht_add_ledger_entries to atomically record slip_verifications
--    and guard against duplicate race conditions via unique constraints
-- ---------------------------------------------------------------------------
drop function if exists public.ht_add_ledger_entries(text, text, jsonb);

create or replace function public.ht_add_ledger_entries(
  p_token text,
  p_id text,
  p_entries jsonb,
  p_slip_verification jsonb default null
)
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_count int;
  v_actor_name text;
  v_row record;
  v_slip_verification_id uuid;
  v_verification_method text;
  v_qr_hash text;
  v_trans_ref text;
begin
  if not app_private.ht_ok(p_token) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  if exists (
    select 1 from jsonb_array_elements(coalesce(p_entries, '[]'::jsonb)) e
    where not exists (
      select 1 from public.group_members gm
      where gm.group_id = (e->>'groupId')::uuid and gm.profile_id = p_id
    )
    or not exists (
      select 1 from public.group_members gm
      where gm.group_id = (e->>'groupId')::uuid and gm.profile_id = (e->>'fromId')
    )
    or not exists (
      select 1 from public.group_members gm
      where gm.group_id = (e->>'groupId')::uuid and gm.profile_id = (e->>'toId')
    )
  ) then
    raise exception 'not a group member' using errcode = '28000';
  end if;

  if p_slip_verification is not null then
    v_qr_hash := nullif(trim(coalesce(p_slip_verification->>'qrHash', '')), '');
    v_trans_ref := nullif(trim(coalesce(p_slip_verification->>'transRef', '')), '');
    v_verification_method := nullif(trim(coalesce(p_slip_verification->>'verificationMethod', '')), '');

    begin
      insert into public.slip_verifications (
        user_id,
        counterparty_id,
        slip_url,
        slip_qr_hash,
        trans_ref,
        amount,
        expected_amount,
        sender_name,
        receiver_name,
        receiver_account,
        transaction_date,
        verification_method,
        status,
        checkslips_id
      ) values (
        p_id,
        p_slip_verification->>'counterpartyId',
        nullif(trim(coalesce(p_slip_verification->>'slipUrl', '')), ''),
        v_qr_hash,
        v_trans_ref,
        nullif(p_slip_verification->>'amount', '')::numeric,
        nullif(p_slip_verification->>'expectedAmount', '')::numeric,
        nullif(trim(coalesce(p_slip_verification->>'senderName', '')), ''),
        nullif(trim(coalesce(p_slip_verification->>'receiverName', '')), ''),
        nullif(trim(coalesce(p_slip_verification->>'receiverAccount', '')), ''),
        nullif(trim(coalesce(p_slip_verification->>'transactionDate', '')), ''),
        case when v_verification_method = 'checkslips' then 'checkslips' else 'vision_ai' end,
        case when (p_slip_verification->>'status') = 'verified' then 'verified' else 'warning' end,
        nullif(trim(coalesce(p_slip_verification->>'checkslipsId', '')), '')
      )
      returning id into v_slip_verification_id;
    exception when unique_violation then
      raise exception 'duplicate_slip' using errcode = '23505';
    end;
  end if;

  insert into public.ledger_entries (
    id, group_id, from_id, to_id, amount, kind, bill_id, slip_url,
    slip_verification_id, verification_method, created_at
  )
  select
    (e->>'id')::uuid,
    (e->>'groupId')::uuid,
    e->>'fromId',
    e->>'toId',
    (e->>'amount')::numeric,
    e->>'kind',
    nullif(e->>'billId', '')::uuid,
    nullif(e->>'slipUrl', ''),
    v_slip_verification_id,
    v_verification_method,
    coalesce((e->>'createdAt')::timestamptz, now())
  from jsonb_array_elements(coalesce(p_entries, '[]'::jsonb)) e
  on conflict do nothing;

  get diagnostics v_count = row_count;

  if v_count > 0 then
    select coalesce(nullif(trim(p.name), ''), 'เพื่อน') into v_actor_name
    from public.profiles p
    where p.id = p_id;

    for v_row in
      select
        case when (e->>'fromId') = p_id then (e->>'toId') else (e->>'fromId') end as counterparty_id,
        (array_agg((e->>'groupId')::uuid))[1] as group_id,
        round(sum((e->>'amount')::numeric), 2) as total_amount
      from jsonb_array_elements(coalesce(p_entries, '[]'::jsonb)) e
      where (e->>'kind') = 'settlement'
      group by 1
    loop
      if v_row.counterparty_id is not null and v_row.counterparty_id <> p_id then
        insert into public.notifications (
          user_id, actor_id, group_id, expense_id, type, title, message, amount
        ) values (
          v_row.counterparty_id,
          p_id,
          v_row.group_id,
          null,
          'settle_up',
          'เคลียร์ยอดหนี้',
          v_actor_name || ' บันทึกการเคลียร์ยอดหนี้',
          v_row.total_amount
        );
      end if;
    end loop;
  end if;

  return v_count;
end;
$function$;

-- ---------------------------------------------------------------------------
-- 5) Update ht_get_state to include verification_method on ledger entries
-- ---------------------------------------------------------------------------
create or replace function public.ht_get_state(p_token text, p_id text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_result jsonb;
begin
  if not app_private.ht_ok(p_token) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  with my_groups as (
    select g.*
    from public.groups g
    join public.group_members gm on gm.group_id = g.id
    where gm.profile_id = p_id
  )
  select jsonb_build_object(
    'profile', (select to_jsonb(p) from public.profiles p where p.id = p_id),
    'members', coalesce((
      select jsonb_agg(to_jsonb(p) order by p.name)
      from public.profiles p
      where p.id in (
        select gm2.profile_id
        from public.group_members gm2
        where gm2.group_id in (select id from my_groups)
      )
    ), '[]'::jsonb),
    'groups', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', g.id,
          'name', g.name,
          'emoji', g.emoji,
          'image_url', g.image_url,
          'invite_code', g.invite_code,
          'location', g.location,
          'created_at', g.created_at,
          'member_ids', coalesce((
            select jsonb_agg(gm.profile_id order by gm.joined_at)
            from public.group_members gm
            where gm.group_id = g.id
          ), '[]'::jsonb)
        )
        order by g.created_at desc
      )
      from my_groups g
    ), '[]'::jsonb),
    'bills', coalesce((
      select jsonb_agg(to_jsonb(b) order by b.created_at desc)
      from public.bills b
      where b.group_id in (select id from my_groups)
    ), '[]'::jsonb),
    'ledger', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', l.id,
          'group_id', l.group_id,
          'from_id', l.from_id,
          'to_id', l.to_id,
          'amount', l.amount,
          'kind', l.kind,
          'bill_id', l.bill_id,
          'has_slip', l.slip_url is not null,
          'verification_method', l.verification_method,
          'created_at', l.created_at
        )
        order by l.created_at desc
      )
      from public.ledger_entries l
      where l.group_id in (select id from my_groups)
    ), '[]'::jsonb),
    'notifications', coalesce((
      select jsonb_agg(to_jsonb(n) order by n.created_at desc)
      from (
        select *
        from public.notifications
        where user_id = p_id
        order by created_at desc
        limit 50
      ) n
    ), '[]'::jsonb),
    'realtime_topic', app_private.ht_user_topic(p_id)
  ) into v_result;

  return v_result;
end;
$function$;
