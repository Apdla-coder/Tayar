begin;

create or replace function public.tayar_delivery_ready()
returns trigger language plpgsql security definer set search_path = 'public' as $function$
begin
  if new.done is true and coalesce(old.done, false) is false then
    if coalesce(length(btrim(coalesce(new.addr, ''))), 0) < 5 then
      raise exception 'اكتب عنوان العميل الأول';
    end if;
    if coalesce(new.price, 0) <= 0 then
      raise exception 'اكتب سعر الطلب الأول';
    end if;
    if coalesce(length(btrim(coalesce(new.phone, ''))), 0) < 5 then
      raise exception 'اكتب رقم العميل الأول';
    end if;
  end if;
  return new;
end $function$;

drop trigger if exists tayar_delivery_ready_trg on public.orders;
create trigger tayar_delivery_ready_trg before update on public.orders
for each row execute function public.tayar_delivery_ready();

create or replace function public.tayar_rest_delivery_ready()
returns trigger language plpgsql security definer set search_path = 'public' as $function$
begin
  if new.status = 'done' and old.status is distinct from 'done' then
    if coalesce(length(btrim(coalesce(new.addr, ''))), 0) < 5 then
      raise exception 'اكتب عنوان العميل الأول';
    end if;
    if coalesce(new.price, 0) <= 0 then
      raise exception 'اكتب سعر الطلب الأول';
    end if;
    if coalesce(length(btrim(coalesce(new.phone, ''))), 0) < 5 then
      raise exception 'اكتب رقم العميل الأول';
    end if;
    if coalesce(btrim(new.done_proof_url), '') = '' then
      raise exception 'صورة الريسيت مطلوبة للتسليم';
    end if;
  end if;
  return new;
end $function$;

drop trigger if exists tayar_rest_delivery_ready_trg on public.rest_orders;
create trigger tayar_rest_delivery_ready_trg before update on public.rest_orders
for each row execute function public.tayar_rest_delivery_ready();

create or replace function public.tayar_rest_admin_notify()
returns trigger language plpgsql security definer set search_path = 'public' as $function$
declare
  v_title text;
  v_body text;
begin
  if new.office_id is null then return new; end if;
  if not public.tayar_is_platform_admin() then return new; end if;
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    v_title := 'إلغاء من الإدارة';
    v_body := 'طلب ' || new.id::text || ' · السبب: ' || coalesce(nullif(btrim(new.cancel_reason), ''), 'من غير سبب');
  elsif new.status is distinct from old.status then
    return new;
  elsif new.addr is distinct from old.addr or new.phone is distinct from old.phone
        or new.note is distinct from old.note or new.price is distinct from old.price then
    v_title := 'تعديل من الإدارة';
    v_body := 'طلب ' || new.id::text || ' · البيانات اتغيّرت';
  else
    return new;
  end if;
  insert into public.notifications(office_id, kind, title, body, order_ref, due_ts)
  values (new.office_id, 'admin_change', v_title, v_body, new.id, now());
  return new;
end $function$;

drop trigger if exists tayar_rest_admin_notify_trg on public.rest_orders;
create trigger tayar_rest_admin_notify_trg after update on public.rest_orders
for each row execute function public.tayar_rest_admin_notify();

commit;
