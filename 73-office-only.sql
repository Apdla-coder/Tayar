create table if not exists public.rest_settle_log (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null,
  office_name text not null default '',
  from_ts bigint not null default 0,
  to_ts bigint not null default 0,
  orders int not null default 0,
  gmv numeric not null default 0,
  fee numeric not null default 0,
  paid numeric not null default 0,
  settled_by uuid,
  created_at timestamptz not null default now()
);
alter table public.rest_settle_log enable row level security;
create index if not exists rest_settle_log_office_idx on public.rest_settle_log (office_id, created_at desc);

create or replace function public.tayar_admin_rest_settle(p_days integer default 7)
returns jsonb
language plpgsql
security definer
set search_path to 'public','auth'
as $function$
declare
  v_from bigint := (extract(epoch from (date_trunc('day', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo'))*1000)::bigint
                   - (greatest(coalesce(p_days,7),1)-1)::bigint*86400000;
begin
  if auth.uid() is null or not exists (select 1 from public.platform_admins where user_id = auth.uid()) then
    raise exception 'مش مصرح';
  end if;

  return jsonb_build_object('ok', true, 'offices', (
    select coalesce(jsonb_agg(to_jsonb(s) order by s.due desc, s.orders desc), '[]'::jsonb)
    from (
      select
        r.office_id,
        coalesce(max(o.name), max(r.office_name), '') as name,
        count(*) as orders,
        coalesce(sum(r.price), 0) as gmv,
        coalesce(sum(round(coalesce(r.price,0) * 0.01, 2)), 0) as due,
        (select coalesce(sum(l.paid), 0) from public.rest_settle_log l
          where l.office_id = r.office_id and l.created_at >= to_timestamp(v_from/1000.0)) as paid,
        (select max(l.created_at) from public.rest_settle_log l where l.office_id = r.office_id) as last_settle_ts
      from public.rest_orders r
      left join public.offices o on o.id = r.office_id
      where r.status = 'done'
        and r.ts >= v_from
        and r.office_id is not null
      group by r.office_id
    ) s
  ));
end
$function$;

create or replace function public.tayar_admin_rest_settle_do(p_office uuid, p_from bigint, p_to bigint, p_paid numeric default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public','auth'
as $function$
declare
  v_uid uuid := auth.uid();
  v_name text := '';
  v_orders int := 0;
  v_gmv numeric := 0;
  v_fee numeric := 0;
  v_paid numeric := 0;
  v_row public.rest_settle_log;
begin
  if v_uid is null or not exists (select 1 from public.platform_admins where user_id = v_uid) then
    raise exception 'مش مصرح';
  end if;
  if p_office is null then
    raise exception 'مطعم غير معروف';
  end if;
  if coalesce(p_from,0) <= 0 or coalesce(p_to,0) <= coalesce(p_from,0) then
    raise exception 'فترة غير صحيحة';
  end if;

  select coalesce(name,'') into v_name from public.offices where id = p_office;
  select count(*),
         coalesce(sum(price), 0),
         coalesce(sum(round(coalesce(price,0) * 0.01, 2)), 0)
    into v_orders, v_gmv, v_fee
    from public.rest_orders
   where office_id = p_office
     and status = 'done'
     and ts >= p_from
     and ts <= p_to;

  v_paid := coalesce(p_paid, v_fee);
  if v_paid < 0 then v_paid := 0; end if;

  insert into public.rest_settle_log (office_id, office_name, from_ts, to_ts, orders, gmv, fee, paid, settled_by)
  values (p_office, v_name, p_from, p_to, v_orders, v_gmv, v_fee, v_paid, v_uid)
  returning * into v_row;

  return jsonb_build_object('ok', true, 'settle', to_jsonb(v_row));
end
$function$;

create or replace function public.tayar_admin_rest_settle_log(p_office uuid default null, p_days integer default 180)
returns jsonb
language plpgsql
security definer
set search_path to 'public','auth'
as $function$
declare
  v_from timestamptz := now() - (greatest(coalesce(p_days,180),1)::text || ' days')::interval;
begin
  if auth.uid() is null or not exists (select 1 from public.platform_admins where user_id = auth.uid()) then
    raise exception 'مش مصرح';
  end if;
  return jsonb_build_object('ok', true, 'settles', (
    select coalesce(jsonb_agg(to_jsonb(s) order by s.created_at desc), '[]'::jsonb)
    from (
      select id, office_id, office_name, from_ts, to_ts, orders, gmv, fee, paid, settled_by, created_at
      from public.rest_settle_log
      where created_at >= v_from
        and (p_office is null or office_id = p_office)
      order by created_at desc
      limit 200
    ) s
  ));
end
$function$;

grant execute on function public.tayar_admin_rest_settle(integer) to authenticated;
grant execute on function public.tayar_admin_rest_settle_do(uuid,bigint,bigint,numeric) to authenticated;
grant execute on function public.tayar_admin_rest_settle_log(uuid,integer) to authenticated;

create or replace function public.tayar_can_see_proof(p text)
returns boolean
language plpgsql
security definer
set search_path to 'public', 'auth'
as $function$
declare
  u uuid := auth.uid();
  v text := public.tayar_proof_path(p);
  d text;
begin
  if u is null or v is null or v = '' then
    return false;
  end if;
  d := split_part(v, '/', 1);
  if d = u::text or d = u::text || 'cap' then
    return true;
  end if;
  if public.tayar_is_platform_admin() then
    return true;
  end if;
  if exists (select 1 from public.rest_orders r
              where r.cap_id = u
                and (public.tayar_proof_path(r.done_proof_url) = v
                     or public.tayar_proof_path(r.proof_url) = v
                     or public.tayar_proof_path(r.problem_proof_url) = v)) then
    return true;
  end if;
  if exists (select 1 from public.rest_orders r
              where (public.tayar_proof_path(r.done_proof_url) = v
                     or public.tayar_proof_path(r.proof_url) = v
)
                and (exists (select 1 from public.office_members om
                              where om.office_id = r.office_id
                                and om.user_id = u
                                and om.status = 'active')
                     or exists (select 1 from public.offices o
                                 where o.id = r.office_id
                                   and o.owner_id = u))) then
    return true;
  end if;
  return false;
end $function$;

create or replace function public.tayar_office_order_edit(p_id bigint, p_phone text, p_addr text, p_note text default ''::text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v rest_orders;
  v_who text := '';
  v_phone text := trim(coalesce(p_phone, ''));
  v_addr text := trim(coalesce(p_addr, ''));
  v_note text := trim(coalesce(p_note, ''));
begin
  if auth.uid() is null then raise exception 'سجّل دخول الأول'; end if;

  select * into v from public.rest_orders where id = p_id for update;
  if not found then raise exception 'الطلب مش موجود'; end if;

  if public.tayar_is_platform_admin() then
    v_who := 'الإدارة';
  else
    raise exception 'مش مصرح';
  end if;

  if v.status in ('done', 'cancelled') then
    raise exception 'الطلب اتقفل، التعديل بيتقفل بعد التسليم أو الإلغاء';
  end if;
  if length(v_addr) < 5 then raise exception 'اكتب عنوان العميل'; end if;

  update public.rest_orders
     set phone = v_phone,
         addr = v_addr,
         note = v_note
   where id = p_id;

  if v.order_id is not null then
    update public.orders
       set phone = v_phone,
           addr = v_addr
     where id = v.order_id;
  end if;

  perform public.tayar_log(p_id, 'edit', lower(v_who), 'تعديل بيانات الأوردر');

  if v.cap_id is not null and v.order_id is not null then
    insert into public.notifications (user_id, kind, title, body, order_ref, due_ts)
    values (v.cap_id, 'order_changed', 'بيانات الأوردر اتغيرت',
      'راجع العنوان والتليفون قبل التسليم · '
      || case when coalesce(v.office_name, '') <> '' then v.office_name || ' · ' else '' end
      || 'العنوان: ' || v_addr
      || case when v_phone <> '' then ' · التليفون: ' || v_phone else '' end
      || case when v_note <> '' then ' · ملاحظة: ' || v_note else '' end,
      v.order_id, now());
  end if;

  return jsonb_build_object('ok', true, 'who', v_who);
end $function$;

create or replace function public.tayar_rest_cancel(p_id bigint, p_reason text default ''::text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_row rest_orders;
  v_who text;
  v_after_report boolean := false;
begin
  if auth.uid() is null then raise exception 'سجّل دخول الأول'; end if;

  select * into v_row from rest_orders where id = p_id for update;
  if v_row.id is null then raise exception 'الطلب مش موجود'; end if;
  if v_row.status = 'cancelled' then return jsonb_build_object('ok', true, 'already', true); end if;
  if v_row.status = 'done' then raise exception 'الطلب اتسلّم خلاص'; end if;

  if public.tayar_is_platform_admin() then
    v_who := 'الإدارة';
  else
    raise exception 'مش مصرح';
  end if;

  update rest_orders
     set status = 'cancelled',
         cancelled_by = v_who,
         cancel_reason = coalesce(p_reason, ''),
         cancelled_ts = (extract(epoch from now()) * 1000)::bigint,
         offer_cap = null,
         offer_until = null
   where id = p_id;

  perform public.tayar_log(p_id, 'cancel', lower(v_who),
    coalesce(p_reason, '') || case when v_after_report then ' · الإلغاء جه بعد بلاغ من الإدارة' else '' end);

  if v_row.cap_id is not null and v_row.order_id is not null then
    insert into public.notifications (user_id, kind, title, body, order_ref, due_ts)
    values (v_row.cap_id, 'order_cancelled', 'الأوردر اتلغى',
      'أوردر ' || p_id::text
      || case when coalesce(v_row.office_name, '') <> '' then ' · ' || v_row.office_name else '' end
      || ' · ' || v_who || ' لغاه'
      || case when v_after_report then ' بعد بلاغ' else '' end
      || ' · مش هيتحسب عليك حاجة',
      p_id, now());
  end if;

  return jsonb_build_object('ok', true);
end $function$;

create or replace function public.tayar_rest_report_order(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v rest_orders;
  v_who text := '';
  v_body text;
begin
  if auth.uid() is null then raise exception 'سجّل دخول الأول'; end if;

  select * into v from public.rest_orders where id = p_id for update;
  if not found then raise exception 'الطلب مش موجود'; end if;

  if public.tayar_is_platform_admin() then
    v_who := 'الإدارة';
  else
    raise exception 'مش مصرح';
  end if;

  perform public.tayar_log(p_id, 'report', lower(v_who), 'بلاغ عن مشكلة في الطلب');

  v_body := 'أوردر ' || p_id::text
    || case when coalesce(v.office_name, '') <> '' then ' · ' || v.office_name else '' end
    || case when coalesce(v.cap_name, '') <> '' then ' · الكابتن ' || v.cap_name else '' end
    || ' · بلاغ من ' || v_who
    || ' · ' || to_char(now() at time zone 'Africa/Cairo', 'DD/MM HH24:MI');

  insert into public.notifications (user_id, kind, title, body, order_ref, due_ts)
  select pa.user_id, 'problem_report', 'بلاغ مشكلة على أوردر', v_body, p_id, now()
  from public.platform_admins pa;

  return jsonb_build_object('ok', true);
end $function$;

drop function if exists public.tayar_rest_escalate(bigint, boolean);

update public.rest_orders set escalated_to_office = false where escalated_to_office;

grant execute on function public.tayar_office_order_edit(bigint,text,text,text) to authenticated;
grant execute on function public.tayar_rest_cancel(bigint,text) to authenticated;
grant execute on function public.tayar_rest_report_order(bigint) to authenticated;
