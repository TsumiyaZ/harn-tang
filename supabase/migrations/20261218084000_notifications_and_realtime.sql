-- In-App Notifications & Realtime Sync for Harn-Tang.
-- Safe to run more than once.

-- ---------------------------------------------------------------------------
-- 1) Notifications table + indexes + RLS
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.profiles(id) on delete cascade,
  actor_id text not null references public.profiles(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  expense_id uuid references public.bills(id) on delete cascade,
  type text not null check (type in ('new_bill', 'settle_up')),
  title text not null,
  message text not null,
  amount numeric(12, 2),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.notifications enable row level security;

create index if not exists idx_notifications_user_created
  on public.notifications (user_id, created_at desc);

create index if not exists idx_notifications_user_unread
  on public.notifications (user_id)
  where is_read = false;

create index if not exists idx_notifications_group_id
  on public.notifications (group_id);

create index if not exists idx_notifications_expense_id
  on public.notifications (expense_id)
  where expense_id is not null;

-- ---------------------------------------------------------------------------
-- 2) Private helpers for per-user unguessable Realtime broadcast topics
--    Keeps all Postgres tables closed under RLS while pushing instant updates.
-- ---------------------------------------------------------------------------
create or replace function app_private.ht_user_topic(p_user_id text)
returns text
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_secret text;
begin
  select value into v_secret
  from app_private.app_config
  where key = 'profile_sync_token_md5';

  if v_secret is null or p_user_id is null then
    return null;
  end if;

  return 'ht_u_' || encode(
    sha256(convert_to(v_secret || ':rt:v1:' || p_user_id, 'utf8')),
    'hex'
  );
end;
$function$;

create or replace function app_private.ht_broadcast_user(
  p_user_id text,
  p_event text,
  p_payload jsonb
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_topic text;
begin
  v_topic := app_private.ht_user_topic(p_user_id);
  if v_topic is null then
    return;
  end if;

  perform realtime.send(
    coalesce(p_payload, '{}'::jsonb),
    p_event,
    v_topic,
    false
  );
end;
$function$;

create or replace function app_private.ht_broadcast_group(
  p_group_id uuid,
  p_event text,
  p_payload jsonb
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_member_id text;
begin
  if p_group_id is null then
    return;
  end if;

  for v_member_id in
    select gm.profile_id
    from public.group_members gm
    where gm.group_id = p_group_id
  loop
    perform app_private.ht_broadcast_user(v_member_id, p_event, p_payload);
  end loop;
end;
$function$;

-- ---------------------------------------------------------------------------
-- 3) Database triggers for Realtime Notifications & App-wide Live Sync
-- ---------------------------------------------------------------------------
create or replace function app_private.ht_trg_notifications_realtime()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if TG_OP = 'INSERT' then
    perform app_private.ht_broadcast_user(
      NEW.user_id,
      'notification_insert',
      jsonb_build_object(
        'notification', jsonb_build_object(
          'id', NEW.id,
          'user_id', NEW.user_id,
          'actor_id', NEW.actor_id,
          'group_id', NEW.group_id,
          'expense_id', NEW.expense_id,
          'type', NEW.type,
          'title', NEW.title,
          'message', NEW.message,
          'amount', NEW.amount,
          'is_read', NEW.is_read,
          'created_at', NEW.created_at
        )
      )
    );
  elsif TG_OP = 'UPDATE' and NEW.is_read is distinct from OLD.is_read then
    perform app_private.ht_broadcast_user(
      NEW.user_id,
      'notification_update',
      jsonb_build_object(
        'notification_id', NEW.id,
        'is_read', NEW.is_read
      )
    );
  end if;
  return null;
end;
$function$;

drop trigger if exists trg_notifications_realtime on public.notifications;
create trigger trg_notifications_realtime
  after insert or update on public.notifications
  for each row
  execute function app_private.ht_trg_notifications_realtime();

create or replace function app_private.ht_trg_group_data_realtime()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_group_id uuid;
  v_extra_user text;
begin
  if TG_TABLE_NAME = 'groups' then
    v_group_id := coalesce(NEW.id, OLD.id);
  else
    v_group_id := coalesce(NEW.group_id, OLD.group_id);
  end if;

  perform app_private.ht_broadcast_group(
    v_group_id,
    'state_sync',
    jsonb_build_object(
      'table', TG_TABLE_NAME,
      'op', TG_OP,
      'group_id', v_group_id
    )
  );

  if TG_TABLE_NAME = 'group_members' then
    v_extra_user := coalesce(NEW.profile_id, OLD.profile_id);
    if v_extra_user is not null then
      perform app_private.ht_broadcast_user(
        v_extra_user,
        'state_sync',
        jsonb_build_object(
          'table', TG_TABLE_NAME,
          'op', TG_OP,
          'group_id', v_group_id
        )
      );
    end if;
  end if;

  return null;
end;
$function$;

drop trigger if exists trg_bills_realtime on public.bills;
create trigger trg_bills_realtime
  after insert or update or delete on public.bills
  for each row
  execute function app_private.ht_trg_group_data_realtime();

drop trigger if exists trg_ledger_realtime on public.ledger_entries;
create trigger trg_ledger_realtime
  after insert or update or delete on public.ledger_entries
  for each row
  execute function app_private.ht_trg_group_data_realtime();

drop trigger if exists trg_groups_realtime on public.groups;
create trigger trg_groups_realtime
  after insert or update on public.groups
  for each row
  execute function app_private.ht_trg_group_data_realtime();

drop trigger if exists trg_group_members_realtime on public.group_members;
create trigger trg_group_members_realtime
  after insert or delete on public.group_members
  for each row
  execute function app_private.ht_trg_group_data_realtime();

create or replace function app_private.ht_trg_profiles_realtime()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_peer_id text;
begin
  perform app_private.ht_broadcast_user(
    NEW.id,
    'state_sync',
    jsonb_build_object('table', 'profiles', 'op', TG_OP)
  );

  for v_peer_id in
    select distinct gm2.profile_id
    from public.group_members gm1
    join public.group_members gm2 on gm2.group_id = gm1.group_id
    where gm1.profile_id = NEW.id
      and gm2.profile_id <> NEW.id
  loop
    perform app_private.ht_broadcast_user(
      v_peer_id,
      'state_sync',
      jsonb_build_object('table', 'profiles', 'op', TG_OP)
    );
  end loop;

  return null;
end;
$function$;

drop trigger if exists trg_profiles_realtime on public.profiles;
create trigger trg_profiles_realtime
  after update on public.profiles
  for each row
  execute function app_private.ht_trg_profiles_realtime();

-- ---------------------------------------------------------------------------
-- 4) Update ht_add_bill to insert notifications for involved group members
--    (excluding the bill creator p_id)
-- ---------------------------------------------------------------------------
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
  v_actor_name text;
  v_group_name text;
  v_recipient_id text;
  v_share numeric(12, 2);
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

  select coalesce(nullif(trim(p.name), ''), 'เพื่อน') into v_actor_name
  from public.profiles p
  where p.id = p_id;

  select coalesce(nullif(trim(g.name), ''), 'กลุ่ม') into v_group_name
  from public.groups g
  where g.id = p_group_id;

  for v_recipient_id in
    select distinct member_id
    from (
      select key as member_id
      from jsonb_each_text(coalesce(v_bill.shares, '{}'::jsonb))
      where coalesce(nullif(value, '')::numeric, 0) > 0.004
      union
      select v_bill.paid_by as member_id
    ) involved
    where member_id is not null
      and member_id <> p_id
      and exists (
        select 1 from public.group_members gm
        where gm.group_id = p_group_id and gm.profile_id = member_id
      )
  loop
    v_share := nullif(coalesce((v_bill.shares->>v_recipient_id)::numeric, 0), 0);

    insert into public.notifications (
      user_id, actor_id, group_id, expense_id, type, title, message, amount
    ) values (
      v_recipient_id,
      p_id,
      p_group_id,
      v_bill.id,
      'new_bill',
      v_bill.title,
      v_actor_name || ' เพิ่มบิลใหม่ ' || v_bill.title || ' ในกลุ่ม ' || v_group_name,
      v_share
    );
  end loop;

  return to_jsonb(v_bill);
end;
$function$;

-- ---------------------------------------------------------------------------
-- 5) Update ht_add_ledger_entries to also create settle_up notifications
-- ---------------------------------------------------------------------------
create or replace function public.ht_add_ledger_entries(
  p_token text,
  p_id text,
  p_entries jsonb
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
-- 6) Update ht_get_state to include notifications + realtime_topic
--    and add mark-read RPCs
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

create or replace function public.ht_mark_notification_read(
  p_token text,
  p_id text,
  p_notification_id uuid
)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not app_private.ht_ok(p_token) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  update public.notifications
  set is_read = true
  where id = p_notification_id
    and user_id = p_id
    and is_read = false;

  return true;
end;
$function$;

create or replace function public.ht_mark_all_notifications_read(
  p_token text,
  p_id text
)
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_count int;
begin
  if not app_private.ht_ok(p_token) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  update public.notifications
  set is_read = true
  where user_id = p_id
    and is_read = false;

  get diagnostics v_count = row_count;
  return v_count;
end;
$function$;
