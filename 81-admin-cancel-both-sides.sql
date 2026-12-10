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

  if v_row.order_id is not null then
    update public.orders
       set cancelled = true
     where id = v_row.order_id
       and coalesce(cancelled, false) = false;
  end if;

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

grant execute on function public.tayar_rest_cancel(bigint,text) to authenticated;
