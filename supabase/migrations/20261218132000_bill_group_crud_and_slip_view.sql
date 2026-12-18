-- Bill Edit/Delete, Group Edit/Leave, and Slip URL Exposure in ht_get_state
-- Safe to run more than once.

-- ---------------------------------------------------------------------------
-- 1) Expose slip_url on ledger entries & preserve historical member names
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
  ),
  visible_member_ids as (
    select gm2.profile_id as profile_id
    from public.group_members gm2
    where gm2.group_id in (select id from my_groups)
    union
    select b.paid_by
    from public.bills b
    where b.group_id in (select id from my_groups)
    union
    select l.from_id
    from public.ledger_entries l
    where l.group_id in (select id from my_groups)
    union
    select l.to_id
    from public.ledger_entries l
    where l.group_id in (select id from my_groups)
  )
  select jsonb_build_object(
    'profile', (select to_jsonb(p) from public.profiles p where p.id = p_id),
    'members', coalesce((
      select jsonb_agg(to_jsonb(p) order by p.name)
      from public.profiles p
      where p.id in (select profile_id from visible_member_ids)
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
          'slip_url', l.slip_url,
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

-- ---------------------------------------------------------------------------
-- 2) Update Bill RPC (replaces bill ledger entries atomically)
-- ---------------------------------------------------------------------------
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

  -- Replace bill debt rows while preserving any existing settlement rows for this bill.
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

-- ---------------------------------------------------------------------------
-- 3) Delete Bill RPC (removes linked ledger entries cleanly before deleting bill)
-- ---------------------------------------------------------------------------
create or replace function public.ht_delete_bill(
  p_token text,
  p_id text,
  p_bill_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_old public.bills;
begin
  if not app_private.ht_ok(p_token) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  select * into v_old from public.bills where id = p_bill_id;
  if not found then
    return null;
  end if;

  if not exists (
    select 1 from public.group_members gm
    where gm.group_id = v_old.group_id and gm.profile_id = p_id
  ) then
    raise exception 'not a group member' using errcode = '28000';
  end if;

  delete from public.ledger_entries where bill_id = p_bill_id;
  delete from public.bills where id = p_bill_id;

  return jsonb_build_object(
    'id', v_old.id,
    'group_id', v_old.group_id,
    'image_url', v_old.image_url
  );
end;
$function$;

-- ---------------------------------------------------------------------------
-- 4) Update Group RPC (name, emoji, image_url)
-- ---------------------------------------------------------------------------
create or replace function public.ht_update_group(
  p_token text,
  p_id text,
  p_group_id uuid,
  p_name text,
  p_emoji text,
  p_image_url text default null
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_old public.groups;
  v_group public.groups;
  v_name text;
begin
  if not app_private.ht_ok(p_token) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  if not exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.profile_id = p_id
  ) then
    raise exception 'not a group member' using errcode = '28000';
  end if;

  select * into v_old from public.groups where id = p_group_id;
  if not found then
    return null;
  end if;

  v_name := coalesce(nullif(trim(p_name), ''), v_old.name);

  update public.groups
  set
    name = v_name,
    emoji = coalesce(nullif(trim(p_emoji), ''), v_old.emoji),
    image_url = nullif(trim(coalesce(p_image_url, '')), '')
  where id = p_group_id
  returning * into v_group;

  return jsonb_build_object(
    'group', jsonb_build_object(
      'id', v_group.id,
      'name', v_group.name,
      'emoji', v_group.emoji,
      'image_url', v_group.image_url,
      'invite_code', v_group.invite_code,
      'location', v_group.location,
      'created_at', v_group.created_at,
      'member_ids', coalesce((
        select jsonb_agg(gm.profile_id order by gm.joined_at)
        from public.group_members gm
        where gm.group_id = v_group.id
      ), '[]'::jsonb)
    ),
    'previous_image_url', v_old.image_url
  );
end;
$function$;

-- ---------------------------------------------------------------------------
-- 5) Leave Group RPC (removes membership; deletes group if last member leaves)
-- ---------------------------------------------------------------------------
create or replace function public.ht_leave_group(
  p_token text,
  p_id text,
  p_group_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_group public.groups;
  v_remaining int;
begin
  if not app_private.ht_ok(p_token) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  if not exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.profile_id = p_id
  ) then
    return jsonb_build_object('left', false, 'group_deleted', false, 'image_url', null);
  end if;

  select * into v_group from public.groups where id = p_group_id;

  delete from public.group_members
  where group_id = p_group_id and profile_id = p_id;

  select count(*) into v_remaining
  from public.group_members
  where group_id = p_group_id;

  if v_remaining = 0 and v_group.id is not null then
    delete from public.groups where id = p_group_id;
    return jsonb_build_object(
      'left', true,
      'group_deleted', true,
      'image_url', v_group.image_url
    );
  end if;

  return jsonb_build_object(
    'left', true,
    'group_deleted', false,
    'image_url', null
  );
end;
$function$;
