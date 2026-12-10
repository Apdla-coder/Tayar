begin;

create or replace function public.tayar_rest_guard()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_admin boolean := coalesce(current_setting('tayar.admin_action', true), '') = 'on';
begin
  if old.status in ('cancelled', 'done') and new.status is distinct from old.status and not v_admin then
    raise exception 'الطلب انتهى ومينفعش يتفتح تاني';
  end if;
  if new.status in ('cancelled', 'done') then
    new.offer_cap := null;
    new.offer_until := null;
  end if;
  if new.status = 'cancelled' then
    new.cancelled_ts := coalesce(new.cancelled_ts, (extract(epoch from now()) * 1000)::bigint);
    if new.order_id is not null then
      perform set_config('tayar.rest_sync', 'on', true);
      update public.orders set cancelled = true where id = new.order_id and cancelled is not true;
      perform set_config('tayar.rest_sync', 'off', true);
    end if;
  end if;
  return new;
end $function$;

create or replace function public.tayar_rest_close_on_order()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if coalesce(current_setting('tayar.rest_sync', true), '') = 'on' then
    return new;
  end if;
  if new.done and (tg_op = 'INSERT' or new.done is distinct from old.done) then
    update public.rest_orders ro set status = 'done'
     where ro.order_id = new.id and ro.status in ('assigned', 'picked')
       and coalesce(ro.done_proof_url, '') <> '';
  elsif new.cancelled and (tg_op = 'INSERT' or new.cancelled is distinct from old.cancelled) then
    update public.rest_orders set status = 'cancelled'
     where order_id = new.id and status in ('assigned', 'picked');
  end if;
  return new;
end $function$;

commit;
