-- Group and bill image storage + columns for Harn-Tang.
-- Safe to run more than once.

-- 1) Columns
alter table public.groups
  add column if not exists image_url text;

alter table public.bills
  add column if not exists image_url text;

-- 2) Public Storage bucket for group avatars and bill photos (5 MB, png/jpeg/webp)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media_public_read" on storage.objects;
create policy "media_public_read"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'media');

drop policy if exists "media_server_insert" on storage.objects;
create policy "media_server_insert"
  on storage.objects
  for insert
  to anon
  with check (bucket_id = 'media');

drop policy if exists "media_server_delete" on storage.objects;
create policy "media_server_delete"
  on storage.objects
  for delete
  to anon
  using (bucket_id = 'media');

-- 3) Update RPCs to persist and return image_url
drop function if exists public.ht_create_group(text, text, text, text, text);

create or replace function public.ht_create_group(
  p_token text,
  p_id text,
  p_name text,
  p_emoji text,
  p_location text default null::text,
  p_image_url text default null::text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_code text;
  v_group public.groups;
begin
  if not app_private.ht_ok(p_token) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  if p_id is null or coalesce(trim(p_name), '') = '' then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_id) then
    raise exception 'unknown profile' using errcode = '22023';
  end if;

  loop
    v_code := app_private.ht_gen_code();
    exit when not exists (select 1 from public.groups g where g.invite_code = v_code);
  end loop;

  insert into public.groups (name, emoji, invite_code, location, image_url, created_by)
  values (
    left(trim(p_name), 80),
    coalesce(nullif(trim(p_emoji), ''), '🎉'),
    v_code,
    nullif(trim(coalesce(p_location, '')), ''),
    nullif(trim(coalesce(p_image_url, '')), ''),
    p_id
  )
  returning * into v_group;

  insert into public.group_members (group_id, profile_id)
  values (v_group.id, p_id)
  on conflict do nothing;

  return jsonb_build_object(
    'id', v_group.id,
    'name', v_group.name,
    'emoji', v_group.emoji,
    'image_url', v_group.image_url,
    'invite_code', v_group.invite_code,
    'location', v_group.location,
    'created_at', v_group.created_at,
    'member_ids', jsonb_build_array(p_id)
  );
end;
$function$;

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
          'created_at', l.created_at
        )
        order by l.created_at desc
      )
      from public.ledger_entries l
      where l.group_id in (select id from my_groups)
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$function$;

create or replace function public.ht_join_group(p_token text, p_id text, p_code text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_group public.groups;
begin
  if not app_private.ht_ok(p_token) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_id) then
    raise exception 'unknown profile' using errcode = '22023';
  end if;

  select * into v_group
  from public.groups g
  where upper(g.invite_code) = upper(trim(coalesce(p_code, '')));

  if not found then
    return null;
  end if;

  insert into public.group_members (group_id, profile_id)
  values (v_group.id, p_id)
  on conflict do nothing;

  return jsonb_build_object(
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
  );
end;
$function$;

create or replace function public.ht_preview_group(p_token text, p_id text, p_code text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_group public.groups;
  v_is_member boolean;
begin
  if not app_private.ht_ok(p_token) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  select * into v_group
  from public.groups g
  where upper(g.invite_code) = upper(trim(coalesce(p_code, '')));

  if not found then
    return null;
  end if;

  select exists (
    select 1 from public.group_members gm
    where gm.group_id = v_group.id and gm.profile_id = p_id
  ) into v_is_member;

  return jsonb_build_object(
    'id', v_group.id,
    'name', v_group.name,
    'emoji', v_group.emoji,
    'image_url', v_group.image_url,
    'invite_code', v_group.invite_code,
    'location', v_group.location,
    'member_count', (select count(*) from public.group_members gm where gm.group_id = v_group.id),
    'total', (select coalesce(sum(b.total), 0) from public.bills b where b.group_id = v_group.id),
    'is_member', v_is_member,
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'avatar_url', p.avatar_url) order by p.name)
      from public.group_members gm
      join public.profiles p on p.id = gm.profile_id
      where gm.group_id = v_group.id
    ), '[]'::jsonb)
  );
end;
$function$;

create or replace function public.ht_add_bill(
  p_token text,
  p_id text,
  p_group_id uuid,
  p_bill jsonb,
  p_entries jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_bill public.bills;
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
  if not exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.profile_id = (p_bill->>'paidById')
  ) then
    raise exception 'payer not in group' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements_text(coalesce(p_bill->'participantIds', '[]'::jsonb)) pid
    where not exists (
      select 1 from public.group_members gm
      where gm.group_id = p_group_id and gm.profile_id = pid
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
      where gm.group_id = p_group_id and gm.profile_id = pid
    )
  ) then
    raise exception 'item participant not in group' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_array_elements(coalesce(p_entries, '[]'::jsonb)) e
    where (e->>'groupId')::uuid <> p_group_id
       or not exists (
         select 1 from public.group_members gm
         where gm.group_id = p_group_id and gm.profile_id = (e->>'fromId')
       )
       or not exists (
         select 1 from public.group_members gm
         where gm.group_id = p_group_id and gm.profile_id = (e->>'toId')
       )
  ) then
    raise exception 'invalid ledger entry' using errcode = '22023';
  end if;

  insert into public.bills (
    id, group_id, title, icon, image_url, paid_by, split_mode, source, items, participant_ids,
    exact_shares, vat_percent, service_percent, subtotal, vat_amount, service_amount,
    total, shares, note, created_at
  ) values (
    (p_bill->>'id')::uuid,
    p_group_id,
    coalesce(nullif(trim(p_bill->>'title'), ''), 'ค่าใช้จ่ายใหม่'),
    coalesce(nullif(p_bill->>'icon', ''), 'receipt_long'),
    nullif(trim(coalesce(p_bill->>'imageUrl', '')), ''),
    p_bill->>'paidById',
    p_bill->>'splitMode',
    coalesce(nullif(p_bill->>'source', ''), 'manual'),
    coalesce(p_bill->'items', '[]'::jsonb),
    coalesce(array(
      select jsonb_array_elements_text(coalesce(p_bill->'participantIds', '[]'::jsonb))
    ), '{}'::text[]),
    case when p_bill ? 'exactShares' then p_bill->'exactShares' else null end,
    coalesce((p_bill->>'vatPercent')::numeric, 0),
    coalesce((p_bill->>'servicePercent')::numeric, 0),
    coalesce((p_bill->>'subtotal')::numeric, 0),
    coalesce((p_bill->>'vatAmount')::numeric, 0),
    coalesce((p_bill->>'serviceAmount')::numeric, 0),
    coalesce((p_bill->>'total')::numeric, 0),
    coalesce(p_bill->'shares', '{}'::jsonb),
    nullif(trim(coalesce(p_bill->>'note', '')), ''),
    coalesce((p_bill->>'createdAt')::timestamptz, now())
  )
  returning * into v_bill;

  insert into public.ledger_entries (id, group_id, from_id, to_id, amount, kind, bill_id, slip_url, created_at)
  select
    (e->>'id')::uuid,
    (e->>'groupId')::uuid,
    e->>'fromId',
    e->>'toId',
    (e->>'amount')::numeric,
    e->>'kind',
    nullif(e->>'billId', '')::uuid,
    nullif(e->>'slipUrl', ''),
    coalesce((e->>'createdAt')::timestamptz, now())
  from jsonb_array_elements(coalesce(p_entries, '[]'::jsonb)) e
  on conflict do nothing;

  return to_jsonb(v_bill);
end;
$function$;
