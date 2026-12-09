create or replace function public.tayar_cap_limit()
returns int language sql immutable as $$ select 3 $$;

create or replace function public.tayar_cap_load(p_cap uuid)
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from public.rest_orders where cap_id = p_cap and status in ('assigned', 'picked')
$$;

create or replace function public.tayar_cap_busy(p_cap uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.tayar_cap_load(p_cap) >= public.tayar_cap_limit()
$$;

revoke all on function public.tayar_cap_load(uuid) from public, anon;
grant execute on function public.tayar_cap_load(uuid) to authenticated;
revoke all on function public.tayar_cap_busy(uuid) from public, anon;
grant execute on function public.tayar_cap_busy(uuid) to authenticated;
grant execute on function public.tayar_cap_limit() to authenticated;

create or replace function public.tayar_rest_accept(p_id bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_row rest_orders; v_shift bigint; v_oid bigint; v_name text; v_raddr text; v_cname text; v_cphone text;
  v_have int; v_cut numeric; v_off boolean; v_now bigint := (extract(epoch from now()) * 1000)::bigint;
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

  v_have := public.tayar_cap_load(auth.uid());
  if v_have >= public.tayar_cap_limit() then
    raise exception 'عندك % أوردرات شغالة والحد الأقصى %، سلّم واحد وبعدين استلم', v_have, public.tayar_cap_limit();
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

select
  public.tayar_cap_limit() as cap_limit,
  (select count(*) from pg_proc where proname = 'tayar_cap_load') as load_fn,
  (select count(*) from pg_proc where proname = 'tayar_rest_accept' and prosrc like '%tayar_cap_limit%') as accept_uses_limit,
  (select count(*) from pg_proc where proname = 'tayar_rest_accept' and prosrc like '%لسه مخلصش%') as old_refusal_left;
