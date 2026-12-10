create table if not exists public.captain_comm_ledger (
  order_id bigint primary key,
  cap_id uuid not null,
  comm numeric not null default 0,
  settle_id uuid,
  settled_by uuid,
  settled_at timestamptz not null default now()
);

create index if not exists captain_comm_ledger_cap_idx on public.captain_comm_ledger (cap_id);
alter table public.captain_comm_ledger enable row level security;

alter table public.captain_settle_log add column if not exists orders_cleared integer not null default 0;
alter table public.captain_settle_log add column if not exists order_ids bigint[] not null default '{}'::bigint[];

insert into public.captain_comm_ledger (order_id, cap_id, comm, settle_id, settled_by, settled_at)
select o.id, o.user_id, coalesce(o.comm, 0), l.id, l.settled_by, l.created_at
  from public.captain_settle_log l
  join public.orders o
    on o.user_id = l.cap_id
   and o.done
   and o.ts >= l.from_ts
   and o.ts <= l.to_ts
   and exists (select 1 from public.rest_orders ro where ro.order_id = o.id)
 where l.from_ts > 0
   and l.to_ts > l.from_ts
 order by l.created_at
on conflict (order_id) do nothing;

create or replace function public.tayar_cap_due(p_cap uuid)
returns numeric
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(sum(coalesce(o.comm, 0)), 0)
    from public.orders o
   where o.user_id = p_cap
     and o.done
     and exists (select 1 from public.rest_orders ro where ro.order_id = o.id)
     and not exists (select 1 from public.captain_comm_ledger l where l.order_id = o.id);
$fn$;

revoke execute on function public.tayar_cap_due(uuid) from public;

create or replace function public.tayar_cap_debt()
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
  v_due numeric := 0;
  v_orders int := 0;
  v_since timestamptz;
begin
  if v_uid is null then
    raise exception 'مش مصرح';
  end if;
  v_due := public.tayar_cap_due(v_uid);
  select count(*) into v_orders
    from public.orders o
   where o.user_id = v_uid
     and o.done
     and exists (select 1 from public.rest_orders ro where ro.order_id = o.id)
     and not exists (select 1 from public.captain_comm_ledger l where l.order_id = o.id);
  select max(created_at) into v_since from public.captain_settle_log where cap_id = v_uid;
  return jsonb_build_object('ok', true, 'debt', v_due, 'orders', v_orders, 'since', v_since);
end $fn$;

create or replace function public.tayar_admin_settle(p_days integer default 7)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_from bigint := (extract(epoch from (date_trunc('day', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo'))*1000)::bigint
                   - (greatest(coalesce(p_days,7),1)-1)::bigint*86400000;
  v_late_ms bigint := 45*60000;
begin
  if auth.uid() is null or not exists (select 1 from public.platform_admins where user_id = auth.uid()) then
    raise exception 'مش مصرح';
  end if;
  return jsonb_build_object('ok', true, 'captains', (
    select coalesce(jsonb_agg(to_jsonb(s) order by s.due desc, s.comm desc, s.orders desc), '[]'::jsonb)
    from (
      select
        u.id as user_id,
        coalesce(p.name,'') as name,
        coalesce(p.photo,'') as photo,
        count(o.id) as orders,
        count(o.id) filter (where o.done) as done,
        coalesce(sum(coalesce(o.fee,0)) filter (where o.done),0) as fee,
        coalesce(sum(case when exists (select 1 from public.rest_orders ro where ro.order_id = o.id) then coalesce(o.comm,0) else 0 end) filter (where o.done),0) as comm,
        coalesce(sum(coalesce(o.price,0)) filter (where o.done),0) as gmv,
        (avg(case when o.done and exists (select 1 from public.rest_orders ro where ro.order_id = o.id) and coalesce(o.done_ts,0) > 0
                  then (o.done_ts - coalesce(nullif(o.picked_ts,0), o.ts)) end) / 1000.0) as avg_sec,
        count(o.id) filter (where o.done and exists (select 1 from public.rest_orders ro where ro.order_id = o.id) and coalesce(o.done_ts,0) > 0
                            and (o.done_ts - coalesce(nullif(o.picked_ts,0), o.ts)) > v_late_ms) as late,
        count(o.id) filter (where o.done and exists (select 1 from public.rest_orders ro where ro.order_id = o.id) and coalesce(o.done_ts,0) > 0) as timed,
        count(o.id) filter (where o.done and coalesce(o.comm,0) > 0
                            and not exists (select 1 from public.rest_orders ru where ru.order_id = o.id)) as unlinked,
        (select coalesce(sum(l.paid),0) from public.captain_settle_log l
          where l.cap_id = u.id and l.created_at >= to_timestamp(v_from/1000.0)) as paid,
        (select max(l.created_at) from public.captain_settle_log l where l.cap_id = u.id) as last_settle_ts,
        public.tayar_cap_due(u.id) as due,
        max(o.ts) as last_ts
      from auth.users u
      join public.profiles p on p.user_id = u.id
      join public.orders o on o.user_id = u.id
      where o.ts >= v_from
        and not exists (select 1 from public.platform_admins a where a.user_id = u.id)
      group by u.id, p.name, p.photo
    ) s
  ));
end $fn$;

create or replace function public.tayar_admin_settle_do(
  p_cap uuid,
  p_from bigint default 0,
  p_to bigint default 0,
  p_paid numeric default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
  v_name text := '';
  v_ids bigint[] := '{}'::bigint[];
  v_comm numeric := 0;
  v_fee numeric := 0;
  v_paid numeric := 0;
  v_from bigint := 0;
  v_to bigint := 0;
  v_row public.captain_settle_log;
begin
  if v_uid is null or not exists (select 1 from public.platform_admins where user_id = v_uid) then
    raise exception 'مش مصرح';
  end if;
  if p_cap is null then
    raise exception 'كابتن غير معروف';
  end if;

  select coalesce(name,'') into v_name from public.profiles where user_id = p_cap;

  select coalesce(array_agg(o.id order by o.id), '{}'::bigint[]),
         coalesce(sum(coalesce(o.comm,0)),0),
         coalesce(sum(coalesce(o.fee,0)),0),
         coalesce(min(o.ts),0),
         coalesce(max(o.ts),0)
    into v_ids, v_comm, v_fee, v_from, v_to
    from public.orders o
   where o.user_id = p_cap
     and o.done
     and exists (select 1 from public.rest_orders ro where ro.order_id = o.id)
     and not exists (select 1 from public.captain_comm_ledger l where l.order_id = o.id);

  if coalesce(array_length(v_ids,1),0) = 0 then
    raise exception 'مفيش عمولة مستحقة على الكابتن';
  end if;

  v_paid := coalesce(p_paid, v_comm);
  if v_paid < 0 then
    v_paid := 0;
  end if;

  insert into public.captain_settle_log (cap_id, cap_name, from_ts, to_ts, orders, collected, comm, paid, settled_by, orders_cleared, order_ids)
  values (p_cap, v_name, v_from, v_to, coalesce(array_length(v_ids,1),0), v_fee, v_comm, v_paid, v_uid, coalesce(array_length(v_ids,1),0), v_ids)
  returning * into v_row;

  insert into public.captain_comm_ledger (order_id, cap_id, comm, settle_id, settled_by)
  select x, p_cap, coalesce(o.comm,0), v_row.id, v_uid
    from unnest(v_ids) as x
    join public.orders o on o.id = x
  on conflict (order_id) do nothing;

  return jsonb_build_object(
    'ok', true,
    'cleared', coalesce(array_length(v_ids,1),0),
    'paid', v_paid,
    'comm', v_comm,
    'due_after', public.tayar_cap_due(p_cap),
    'settle', to_jsonb(v_row)
  );
end $fn$;

grant execute on function public.tayar_cap_debt() to authenticated;
grant execute on function public.tayar_admin_settle(integer) to authenticated;
grant execute on function public.tayar_admin_settle_do(uuid, bigint, bigint, numeric) to authenticated;
