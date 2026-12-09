create or replace function public.tayar_rest_assign(p_id bigint, p_cap uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_row rest_orders; v_shift bigint; v_oid bigint; v_name text; v_raddr text; v_net numeric;
  v_cname text; v_cphone text; v_cut numeric; v_old uuid; v_oldname text; v_oldoid bigint; v_have int;
  v_now bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  if auth.uid() is null then raise exception 'سجّل دخول الأول'; end if;

  select * into v_row from rest_orders where id = p_id for update;
  if v_row.id is null then raise exception 'الطلب مش موجود'; end if;
  if not (public.tayar_is_platform_admin() or v_row.office_id in (select public.tayar_my_admin_office_ids())) then
    raise exception 'مش مصرح';
  end if;
  if p_cap is null then raise exception 'اختار كابتن'; end if;
  if v_row.status = 'done' then raise exception 'الطلب اتسلّم خلاص'; end if;
  if v_row.status = 'assigned' and v_row.cap_id = p_cap then
    return jsonb_build_object('ok', true, 'order_id', v_row.order_id, 'already', true);
  end if;
  if v_row.status = 'picked' and v_row.cap_id = p_cap then
    return jsonb_build_object('ok', true, 'order_id', v_row.order_id, 'already', true);
  end if;
  if public.tayar_cap_off(p_cap) then raise exception 'استقبال الطلبات موقوف عند الكابتن ده'; end if;
  if p_cap = any(coalesce(v_row.declined, '{}'::uuid[])) then raise exception 'الكابتن ده رفض الطلب ده قبل كده'; end if;

  if exists (select 1 from rest_captains rc where rc.cap_id = p_cap)
     and not exists (select 1 from rest_captains rc2 where rc2.cap_id = p_cap and rc2.office_id = v_row.office_id) then
    raise exception 'الكابتن ده مربوط بمطعم تاني';
  end if;

  select id into v_shift from shifts where user_id = p_cap and end_ts is null order by start_ts desc limit 1;
  if v_shift is null then raise exception 'الكابتن مش على شفت دلوقتي'; end if;

  select count(*)::int into v_have from rest_orders ro
   where ro.cap_id = p_cap and ro.status in ('assigned','picked') and ro.id <> p_id;
  if v_have >= public.tayar_cap_limit() then
    raise exception 'عند الكابتن % أوردرات شغالة والحد الأقصى %', v_have, public.tayar_cap_limit();
  end if;

  v_old := v_row.cap_id;
  v_oldname := v_row.cap_name;
  v_oldoid := v_row.order_id;

  if v_old is not null and v_row.status in ('assigned','picked') then
    if v_oldoid is not null then
      update orders set cancelled = true where id = v_oldoid;
    end if;
    perform public.tayar_log(p_id, 'reassign_out', 'admin', coalesce(v_oldname, ''));
  end if;

  v_cut := coalesce(v_row.cap_cut, 0);
  if v_cut < 0 then v_cut := 0; end if;
  if v_cut > coalesce(v_row.fee, 0) then v_cut := coalesce(v_row.fee, 0); end if;
  v_net := coalesce(v_row.fee, 0) - v_cut;

  v_name := v_row.office_name;
  v_raddr := v_row.office_addr;
  select coalesce(name, '') into v_cname from profiles where user_id = p_cap;
  select split_part(coalesce(email, ''), '@', 1) into v_cphone from auth.users where id = p_cap;
  v_cname := coalesce(v_cname, '');
  v_cphone := coalesce(v_cphone, '');

  insert into orders (id, user_id, shift_id, phone, phone2, addr, price, fee, comm, tip, notes, ts, day, done, cancelled)
  values ((extract(epoch from clock_timestamp())*1000)::bigint * 1000 + floor(random()*1000)::bigint,
          p_cap, v_shift, v_row.phone, '', v_row.addr, v_row.price, v_row.fee, v_cut, 0,
          'توصيل مطعم · استلام من: ' || v_name || case when v_raddr <> '' then ' — ' || v_raddr else '' end,
          v_now, to_char((to_timestamp(v_now / 1000.0)) at time zone 'Africa/Cairo', 'YYYY-MM-DD'), false, false)
  returning id into v_oid;

  update rest_orders
     set status = 'assigned', cap_id = p_cap, cap_name = v_cname, cap_phone = v_cphone,
         comm = v_net, tcut = v_cut, order_id = v_oid,
         offer_cap = null, offer_until = null,
         picked_ts = null, done_ts = null,
         assigned_ts = v_now, assign_src = 'admin'
   where id = p_id;

  perform public.tayar_log(p_id, 'assign', 'admin', '');

  return jsonb_build_object('ok', true, 'order_id', v_oid);
end $$;

select
  (select count(*) from pg_proc where proname = 'tayar_rest_assign' and prosrc like '%tayar_cap_limit%') as assign_uses_limit,
  (select count(*) from pg_proc where proname = 'tayar_rest_assign' and prosrc like '%أوردر شغال%') as old_refusal_left,
  (select count(*) from pg_proc where proname = 'tayar_cap_limit') as limit_fn;
