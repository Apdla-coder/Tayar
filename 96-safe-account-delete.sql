create or replace function public.tayar_cap_delete_check(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  v_orders int := 0;
  v_rest int := 0;
  v_shifts int := 0;
  v_admin int := 0;
  v_offices int := 0;
  v_owner int := 0;
  v_pa int := 0;
  v_n int := 0;
  v_block text[] := '{}';
  r record;
begin
  if auth.uid() is null then raise exception 'سجّل دخول الأول'; end if;
  if not exists (select 1 from public.platform_admins pa where pa.user_id = auth.uid()) then raise exception 'مش مسموح'; end if;
  if p_user is null then raise exception 'اختار الحساب الأول'; end if;
  if p_user = auth.uid() then raise exception 'مش ممكن تحذف حسابك انت'; end if;

  select count(*) into v_pa from public.platform_admins where user_id = p_user;
  if v_pa > 0 then v_block := v_block || 'platform_admin'::text; end if;

  select count(*) into v_owner from public.offices o where o.owner_id = p_user;
  if v_owner > 0 then v_block := v_block || 'owns_office'::text; end if;

  select count(*) into v_admin from public.office_members m
   where m.user_id = p_user and m.role = 'admin' and m.status = 'active';
  if v_admin > 0 then v_block := v_block || 'office_admin'::text; end if;

  select count(distinct m.office_id) into v_offices from public.office_members m
   where m.user_id = p_user and m.status = 'active';
  if v_offices > 1 then v_block := v_block || 'multiple_offices'::text; end if;

  select count(*) into v_orders from public.orders o where o.user_id = p_user;
  if v_orders > 0 then v_block := v_block || 'orders'::text; end if;

  select count(*) into v_rest from public.rest_orders ro where ro.cap_id = p_user;
  if v_rest > 0 then v_block := v_block || 'rest_orders'::text; end if;

  select count(*) into v_shifts from public.shifts s where s.user_id = p_user;
  if v_shifts > 0 then v_block := v_block || 'shifts'::text; end if;

  for r in
    select c.conrelid::regclass as tbl, a.attname as col
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
     where c.contype = 'f'
       and c.confrelid = 'auth.users'::regclass
       and array_length(c.conkey, 1) = 1
  loop
    if r.tbl::text in ('orders','rest_orders','shifts','office_members','profiles','notifications','rest_captains','captain_flags','platform_admins','offices') then
      continue;
    end if;
    v_n := 0;
    execute format('select count(*) from %s where %I = $1', r.tbl, r.col) into v_n using p_user;
    if v_n > 0 then v_block := v_block || (r.tbl::text); end if;
  end loop;

  return jsonb_build_object(
    'ok', true,
    'eligible', (array_length(v_block, 1) is null),
    'blockers', to_jsonb(v_block),
    'orders', v_orders,
    'rest_orders', v_rest,
    'shifts', v_shifts,
    'offices', v_offices
  );
end $fn$;

create or replace function public.tayar_cap_delete(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  v_chk jsonb;
begin
  v_chk := public.tayar_cap_delete_check(p_user);
  if not coalesce((v_chk->>'eligible')::boolean, false) then
    raise exception 'الحساب ده عليه سجلات أو ارتباطات، مش هيتحذف. أوقفه بدل كده.';
  end if;

  delete from public.notifications where user_id = p_user;
  delete from public.rest_captains where cap_id = p_user;
  delete from public.captain_flags where cap_id = p_user;
  delete from public.office_members where user_id = p_user;
  delete from public.profiles where user_id = p_user;
  delete from auth.users where id = p_user;

  return jsonb_build_object('ok', true, 'deleted', true);
end $fn$;

grant execute on function public.tayar_cap_delete_check(uuid) to authenticated;
grant execute on function public.tayar_cap_delete(uuid) to authenticated;
