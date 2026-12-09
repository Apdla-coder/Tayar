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

  if not pg_try_advisory_xact_lock(hashtext('tayar_off:' || o.office_id::text)::bigint) then
    return jsonb_build_object('ok', true, 'state', 'busy');
  end if;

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
  (select count(*) from pg_proc where proname = 'tayar_rest_advance') as adv_fn,
  (select count(*) from pg_proc where proname = 'tayar_rest_advance' and prosrc like '%pg_try_advisory_xact_lock%') as adv_advlock,
  (select count(*) from pg_proc where proname = 'tayar_rest_advance' and prosrc like '%offices where id = o.office_id for update%') as adv_offlock;
