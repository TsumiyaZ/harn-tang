-- Disable bill deletion completely and restrict bill editing to the bill payer only.
-- Safe to run more than once.

drop function if exists public.ht_delete_bill(text, text, uuid);

create or replace function public.ht_update_bill(
  p_token text,
  p_id text,
  p_bill_id uuid,
  p_bill jsonb,
  p_entries jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_old public.bills;
  v_bill public.bills;
  v_group_id uuid;
begin
  if not app_private.ht_ok(p_token) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  select * into v_old from public.bills where id = p_bill_id;
  if not found then
    return null;
  end if;
  v_group_id := v_old.group_id;

  if not exists (
    select 1 from public.group_members gm
    where gm.group_id = v_group_id and gm.profile_id = p_id
  ) then
    raise exception 'not a group member' using errcode = '28000';
  end if;

  if v_old.paid_by <> p_id then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.group_members gm
    where gm.group_id = v_group_id and gm.profile_id = (p_bill->>'paidById')
  ) then
    raise exception 'payer not in group' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements_text(coalesce(p_bill->'participantIds', '[]'::jsonb)) pid
    where not exists (
      select 1 from public.group_members gm
      where gm.group_id = v_group_id and gm.profile_id = pid
    )
  ) then
    raise exception 'participant not in group' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(coalesce(p_bill->'items', '[]'::jsonb)) item,
         jsonb_array_elements_text(coalesce(item->'participantIds', '[]'::jsonb)) pid
    where not exists (
      select 1 from public.group_members gm
      where gm.group_id = v_group_id and gm.profile_id = pid
    )
  ) then
    raise exception 'item participant not in group' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_array_elements(coalesce(p_entries, '[]'::jsonb)) e
    where (e->>'groupId')::uuid <> v_group_id
       or not exists (
         select 1 from public.group_members gm
         where gm.group_id = v_group_id and gm.profile_id = (e->>'fromId')
       )
       or not exists (
         select 1 from public.group_members gm
         where gm.group_id = v_group_id and gm.profile_id = (e->>'toId')
       )
  ) then
    raise exception 'invalid ledger entry' using errcode = '22023';
  end if;

  update public.bills
  set
    title = coalesce(nullif(trim(p_bill->>'title'), ''), v_old.title),
    icon = coalesce(nullif(p_bill->>'icon', ''), v_old.icon),
    image_url = nullif(trim(coalesce(p_bill->>'imageUrl', '')), ''),
    paid_by = p_bill->>'paidById',
    split_mode = p_bill->>'splitMode',
    items = coalesce(p_bill->'items', '[]'::jsonb),
    participant_ids = coalesce(array(
      select jsonb_array_elements_text(coalesce(p_bill->'participantIds', '[]'::jsonb))
    ), '{}'::text[]),
    exact_shares = case when p_bill ? 'exactShares' then p_bill->'exactShares' else null end,
    vat_percent = coalesce((p_bill->>'vatPercent')::numeric, 0),
    service_percent = coalesce((p_bill->>'servicePercent')::numeric, 0),
    subtotal = coalesce((p_bill->>'subtotal')::numeric, 0),
    vat_amount = coalesce((p_bill->>'vatAmount')::numeric, 0),
    service_amount = coalesce((p_bill->>'serviceAmount')::numeric, 0),
    total = coalesce((p_bill->>'total')::numeric, 0),
    shares = coalesce(p_bill->'shares', '{}'::jsonb),
    note = nullif(trim(coalesce(p_bill->>'note', '')), '')
  where id = p_bill_id
  returning * into v_bill;

  delete from public.ledger_entries
  where bill_id = p_bill_id
    and kind = 'bill';

  insert into public.ledger_entries (id, group_id, from_id, to_id, amount, kind, bill_id, slip_url, created_at)
  select
    (e->>'id')::uuid,
    (e->>'groupId')::uuid,
    e->>'fromId',
    e->>'toId',
    (e->>'amount')::numeric,
    'bill',
    p_bill_id,
    null,
    v_old.created_at
  from jsonb_array_elements(coalesce(p_entries, '[]'::jsonb)) e;

  return jsonb_build_object(
    'bill', to_jsonb(v_bill),
    'previous_image_url', v_old.image_url
  );
end;
$function$;
