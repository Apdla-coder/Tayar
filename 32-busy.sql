create or replace function public.tayar_cap_busy(p_cap uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.rest_orders where cap_id = p_cap and status in ('assigned', 'picked'))
$$;

revoke all on function public.tayar_cap_busy(uuid) from public, anon;
grant execute on function public.tayar_cap_busy(uuid) to authenticated;

create or replace function public.tayar_rest_close_on_order()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.done and (tg_op = 'INSERT' or new.done is distinct from old.done) then
    update public.rest_orders set status = 'done'
     where order_id = new.id and status in ('assigned', 'picked');
  elsif new.cancelled and (tg_op = 'INSERT' or new.cancelled is distinct from old.cancelled) then
    update public.rest_orders set status = 'cancelled'
     where order_id = new.id and status in ('assigned', 'picked');
  end if;
  return new;
end $$;

drop trigger if exists tayar_rest_close_trg on public.orders;
create trigger tayar_rest_close_trg
after insert or update of done, cancelled on public.orders
for each row execute function public.tayar_rest_close_on_order();

update public.rest_orders ro set status = 'done'
  from public.orders o
 where o.id = ro.order_id and o.done and ro.status in ('assigned', 'picked');

update public.rest_orders ro set status = 'cancelled'
  from public.orders o
 where o.id = ro.order_id and o.cancelled and ro.status in ('assigned', 'picked');

create or replace function public.tayar_rest_accept(p_id bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_row rest_orders; v_shift bigint; v_oid bigint; v_name text; v_raddr text; v_cname text; v_cphone text;
  v_cut numeric; v_off boolean; v_now bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  if auth.uid() is null then raise exception 'سجّل دخول الأول'; end if;

  v_off := exists (select 1 from public.captain_flags f where f.cap_id = auth.uid() and f.orders_off);
  if v_off then raise exception 'استقبال الطلبات موقوف عندك. كلّم إدارة طيّار بنها.'; end if;

  select * into v_row from rest_orders where id = p_id for update;
  if v_row.id is null then raise exception 'الطلب مش موجود'; end if;

  if v_row.cap_id = auth.uid() and v_row.status in ('assigned','picked') then
    return jsonb_build_object('ok', true, 'order_id', v_row.order_id, 'already', true);
  end if;
  if v_row.status = 'cancelled' then raise exception 'الطلب ده اتلغى'; end if;
  if v_row.status = 'done' then raise exception 'الطلب اتسلّم خلاص'; end if;
  if v_row.status <> 'new' then raise exception 'الطلب اتاخد من كابتن تاني'; end if;
  if auth.uid() = any(coalesce(v_row.declined, '{}'::uuid[])) then raise exception 'انت رفضت الطلب ده قبل كده'; end if;

  if coalesce(v_row.pool, 'open') = 'linked' and v_row.offer_cap is not null and v_row.offer_cap <> auth.uid() then
    raise exception 'الطلب ده مش عندك دلوقتي';
  end if;

  if exists (select 1 from rest_captains rc where rc.cap_id = auth.uid())
     and not exists (select 1 from rest_captains rc2 where rc2.cap_id = auth.uid() and rc2.office_id = v_row.office_id) then
    raise exception 'الطلب ده لمطعم تاني';
  end if;

  update rest_orders ro set status = 'done'
    from orders o
   where o.id = ro.order_id and o.done and ro.cap_id = auth.uid() and ro.status in ('assigned', 'picked');
  update rest_orders ro set status = 'cancelled'
    from orders o
   where o.id = ro.order_id and o.cancelled and ro.cap_id = auth.uid() and ro.status in ('assigned', 'picked');

  if exists (select 1 from rest_orders ro where ro.cap_id = auth.uid() and ro.status in ('assigned', 'picked') and ro.id <> p_id) then
    raise exception 'عندك أوردر شغال لسه مخلصش، اقفله الأول وبعدين استلم';
  end if;

  select id into v_shift from shifts where user_id = auth.uid() and end_ts is null order by start_ts desc limit 1;
  if v_shift is null then raise exception 'ابدأ الشفت الأول عشان تستلم طلبات'; end if;

  v_cut := coalesce(v_row.cap_cut, 0);
  if v_cut < 0 then v_cut := 0; end if;
  if v_cut > coalesce(v_row.fee, 0) then v_cut := coalesce(v_row.fee, 0); end if;

  update rest_orders
     set status = 'assigned', cap_id = auth.uid(),
         comm = coalesce(fee, 0) - v_cut, tcut = v_cut,
         offer_cap = null, offer_until = null,
         assigned_ts = v_now, assign_src = 'auto'
   where id = p_id and status = 'new'
  returning * into v_row;

  if v_row.id is null then raise exception 'الطلب اتاخد من كابتن تاني'; end if;

  v_name := v_row.office_name;
  v_raddr := v_row.office_addr;
  select coalesce(name, '') into v_cname from profiles where user_id = auth.uid();
  select split_part(coalesce(email, ''), '@', 1) into v_cphone from auth.users where id = auth.uid();
  v_cname := coalesce(v_cname, '');
  v_cphone := coalesce(v_cphone, '');

  insert into orders (id, user_id, shift_id, phone, phone2, addr, price, fee, comm, tip, notes, ts, day, done, cancelled)
  values ((extract(epoch from clock_timestamp())*1000)::bigint * 1000 + floor(random()*1000)::bigint,
          auth.uid(), v_shift, v_row.phone, '', v_row.addr, v_row.price, v_row.fee, v_cut, 0,
          'توصيل مطعم · استلام من: ' || v_name || case when v_raddr <> '' then ' — ' || v_raddr else '' end,
          v_now, to_char((to_timestamp(v_now / 1000.0)) at time zone 'Africa/Cairo', 'YYYY-MM-DD'), false, false)
  returning id into v_oid;

  update rest_orders set order_id = v_oid, cap_name = v_cname, cap_phone = v_cphone where id = p_id;

  perform public.tayar_log(p_id, 'accept', 'captain', '');

  return jsonb_build_object('ok', true, 'order_id', v_oid);
end $$;

create or replace function public.tayar_rest_advance(p_id bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  o rest_orders;
  v_now bigint := (extract(epoch from now()) * 1000)::bigint;
  v_next uuid;
  v_links int;
  v_turn int;
  v_lat double precision;
  v_lng double precision;
begin
  select * into o from rest_orders where id = p_id for update;
  if o.id is null then return jsonb_build_object('ok', false, 'state', 'missing'); end if;
  if o.status <> 'new' then return jsonb_build_object('ok', true, 'state', 'closed'); end if;
  if o.offer_cap is not null and coalesce(o.offer_until, 0) > v_now then
    return jsonb_build_object('ok', true, 'state', 'waiting', 'cap', o.offer_cap, 'until', o.offer_until);
  end if;

  perform 1 from offices where id = o.office_id for update;

  select count(*) into v_links from rest_captains where office_id = o.office_id;

  if v_links = 0 then
    select p.lat, p.lng into v_lat, v_lng from public.tayar_zone_point(o.zone) p;
    if v_lat is null then
      update rest_orders set pool = 'open', offer_cap = null, offer_until = null where id = o.id;
      return jsonb_build_object('ok', true, 'state', 'open', 'why', 'no_point');
    end if;

    select c.user_id into v_next
      from public.captain_locations c
      join public.shifts s on s.user_id = c.user_id and s.end_ts is null
     where c.updated_at >= now() - interval '10 minutes'
       and c.lat is not null
       and c.lng is not null
       and not (c.user_id = any(coalesce(o.offer_tried, '{}'::uuid[])))
       and not exists (
         select 1 from public.rest_captains rc
          where rc.cap_id = c.user_id and rc.office_id <> o.office_id)
       and not public.tayar_cap_busy(c.user_id)
     order by
       (6371000 * 2 * asin(sqrt(
          power(sin(radians(c.lat - v_lat) / 2), 2) +
          cos(radians(v_lat)) * cos(radians(c.lat)) * power(sin(radians(c.lng - v_lng) / 2), 2)
       ))),
       c.updated_at desc
     limit 1;

    if v_next is null then
      update rest_orders set pool = 'open', offer_cap = null, offer_until = null where id = o.id;
      return jsonb_build_object('ok', true, 'state', 'open', 'why', 'no_nearby');
    end if;

    v_turn := 60;
  else
    select rc.cap_id into v_next
      from rest_captains rc
     where rc.office_id = o.office_id
       and not (rc.cap_id = any(coalesce(o.offer_tried, '{}'::uuid[])))
       and exists (select 1 from shifts s where s.user_id = rc.cap_id and s.end_ts is null)
       and not public.tayar_cap_busy(rc.cap_id)
     order by rc.last_offered_ts, rc.added_at
     limit 1;

    if v_next is null then
      update rest_orders set pool = 'open', offer_cap = null, offer_until = null where id = o.id;
      return jsonb_build_object('ok', true, 'state', 'open');
    end if;

    v_turn := greatest(30, least(60, (180 / greatest(1, v_links))));
  end if;

  update rest_orders
     set offer_cap = v_next,
         offer_until = v_now + v_turn * 1000,
         offer_tried = coalesce(offer_tried, '{}'::uuid[]) || v_next,
         pool = 'linked'
   where id = o.id;

  update rest_captains set last_offered_ts = v_now where office_id = o.office_id and cap_id = v_next;

  return jsonb_build_object('ok', true, 'state', 'offered', 'cap', v_next, 'until', v_now + v_turn * 1000, 'turn', v_turn);
end $$;
select
  (select count(*) from pg_proc where proname = 'tayar_cap_busy') as busy_fn,
  (select count(*) from pg_trigger where tgname = 'tayar_rest_close_trg') as close_trg,
  (select count(*) from public.rest_orders ro join public.orders o on o.id = ro.order_id
    where o.done and ro.status in ('assigned', 'picked')) as still_stuck;
