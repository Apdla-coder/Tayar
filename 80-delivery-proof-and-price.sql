alter table public.rest_orders add column if not exists price numeric;

create or replace function public.tayar_rest_close_on_order()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.done and (tg_op = 'INSERT' or new.done is distinct from old.done) then
    update public.rest_orders ro set status = 'done'
     where ro.order_id = new.id and ro.status in ('assigned', 'picked')
       and coalesce(ro.done_proof_url, '') <> '';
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

create or replace function public.tayar_rest_fill_price()
returns trigger language plpgsql security definer set search_path = public as $$
declare v numeric;
begin
  if new.price is null and new.order_id is not null then
    select o.price into v from public.orders o where o.id = new.order_id;
    if v is not null then new.price := v; end if;
  end if;
  return new;
end $$;

drop trigger if exists tayar_rest_price_trg on public.rest_orders;
create trigger tayar_rest_price_trg
before insert or update of order_id on public.rest_orders
for each row execute function public.tayar_rest_fill_price();

create or replace function public.tayar_orders_sync_price()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.price is not null and (tg_op = 'INSERT' or new.price is distinct from old.price) then
    update public.rest_orders ro set price = new.price
     where ro.order_id = new.id
       and ro.price is distinct from new.price;
  end if;
  return new;
end $$;

drop trigger if exists tayar_orders_price_trg on public.orders;
create trigger tayar_orders_price_trg
after insert or update of price on public.orders
for each row execute function public.tayar_orders_sync_price();

update public.rest_orders ro set price = o.price
  from public.orders o
 where o.id = ro.order_id
   and o.price is not null
   and ro.price is distinct from o.price;

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig
             from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = 'tayar_push_pub' loop
    execute 'grant execute on function ' || r.sig || ' to authenticated';
  end loop;
end $$;

alter table public.push_subs enable row level security;
drop policy if exists push_subs_self on public.push_subs;
create policy push_subs_self on public.push_subs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.push_subs to authenticated;
