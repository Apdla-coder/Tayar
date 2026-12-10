create table if not exists public.order_edit_log (
  id uuid primary key default gen_random_uuid(),
  order_id bigint not null,
  scope text not null default 'own',
  field text not null,
  old_value text not null default '',
  new_value text not null default '',
  edited_by uuid,
  edited_by_name text not null default '',
  created_at timestamptz not null default now()
);
alter table public.order_edit_log enable row level security;
create index if not exists order_edit_log_order_idx on public.order_edit_log (scope, order_id, created_at desc);

create or replace function public.tayar_has_col(p_tbl text, p_col text)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = p_tbl and column_name = p_col
  )
$$;

create or replace function public.tayar_admin_cap_list()
returns jsonb
language plpgsql
security definer
set search_path to 'public','auth'
as $function$
declare
  v jsonb;
begin
  if auth.uid() is null or not exists (select 1 from public.platform_admins where user_id = auth.uid()) then
    raise exception 'مش مصرح';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'user_id', u.id,
           'name', coalesce(p.name, ''),
           'phone', coalesce(nullif(split_part(coalesce(u.email,''), '@', 1), ''), '')
         ) order by coalesce(p.name, '')), '[]'::jsonb)
    into v
    from auth.users u
    left join public.profiles p on p.user_id = u.id
   where not exists (select 1 from public.platform_admins a where a.user_id = u.id);
  return jsonb_build_object('ok', true, 'captains', v);
end $function$;

create or replace function public.tayar_admin_order_get(p_scope text, p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path to 'public','auth'
as $function$
declare
  v_scope text := lower(coalesce(p_scope, 'own'));
  v_row jsonb;
  v_ord jsonb;
  v_oid bigint;
begin
  if auth.uid() is null or not exists (select 1 from public.platform_admins where user_id = auth.uid()) then
    raise exception 'مش مصرح';
  end if;
  if v_scope = 'rest' then
    select to_jsonb(r) into v_row from public.rest_orders r where r.id = p_id;
    if v_row is null then raise exception 'الأوردر مش موجود'; end if;
    v_oid := nullif(v_row->>'order_id', '')::bigint;
    if v_oid is not null then
      select to_jsonb(o) into v_ord from public.orders o where o.id = v_oid;
      if v_ord is not null then
        v_row := v_row || jsonb_build_object(
          'phone2', coalesce(nullif(v_row->>'phone2', ''), v_ord->>'phone2', ''),
          'notes', coalesce(v_ord->>'notes', ''),
          'cap_id', coalesce(nullif(v_row->>'cap_id', ''), v_ord->>'user_id')
        );
      end if;
    end if;
  else
    select to_jsonb(o) into v_row from public.orders o where o.id = p_id;
    if v_row is null then raise exception 'الأوردر مش موجود'; end if;
    v_row := v_row || jsonb_build_object('note', coalesce(v_row->>'notes', ''));
  end if;
  return jsonb_build_object('ok', true, 'order', v_row);
end $function$;

create or replace function public.tayar_admin_order_full_edit(p_scope text, p_id bigint, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public','auth'
as $function$
declare
  v_uid uuid := auth.uid();
  v_name text := '';
  v_scope text := lower(coalesce(p_scope, 'own'));
  v_tbl text;
  v_row record;
  v_oid bigint;
  v_old_cap uuid;
  v_new_cap uuid;
  v_cap_name text := '';
  v_cap_phone text := '';
  v_set jsonb := '{}'::jsonb;
  v_set2 jsonb := '{}'::jsonb;
  v_changed jsonb := '[]'::jsonb;
  v_sql text;
  v_new text;
  v_old text;
  v_notify boolean := false;
  v_cap_changed boolean := false;
  v_park uuid;
  v_ref bigint;
  v_body text;
begin
  if v_uid is null or not exists (select 1 from public.platform_admins where user_id = v_uid) then
    raise exception 'مش مصرح';
  end if;
  select coalesce(name, '') into v_name from public.profiles where user_id = v_uid;
  if coalesce(v_name, '') = '' then v_name := 'الإدارة'; end if;

  if v_scope = 'rest' then
    select * into v_row from public.rest_orders where id = p_id for update;
    if v_row.id is null then raise exception 'الأوردر مش موجود'; end if;
    v_tbl := 'rest_orders';
    v_oid := v_row.order_id;
    v_old_cap := v_row.cap_id;
  else
    select * into v_row from public.orders where id = p_id for update;
    if v_row.id is null then raise exception 'الأوردر مش موجود'; end if;
    v_tbl := 'orders';
    v_oid := null;
    v_old_cap := v_row.user_id;
  end if;

  if p_payload ? 'phone' then
    v_new := trim(coalesce(p_payload->>'phone', ''));
    v_old := coalesce(v_row.phone, '');
    if v_new <> v_old then
      v_set := v_set || jsonb_build_object('phone', v_new);
      if v_oid is not null then v_set2 := v_set2 || jsonb_build_object('phone', v_new); end if;
      v_changed := v_changed || jsonb_build_array(jsonb_build_object('field', 'phone', 'old', v_old, 'new', v_new));
      v_notify := true;
    end if;
  end if;

  if p_payload ? 'phone2' then
    v_new := trim(coalesce(p_payload->>'phone2', ''));
    if v_scope = 'rest' and not public.tayar_has_col('rest_orders', 'phone2') then
      v_old := coalesce((select o.phone2 from public.orders o where o.id = v_oid), '');
    else
      v_old := coalesce(v_row.phone2, '');
    end if;
    if v_new <> v_old then
      if v_scope = 'own' or public.tayar_has_col('rest_orders', 'phone2') then
        v_set := v_set || jsonb_build_object('phone2', v_new);
      end if;
      if v_oid is not null then v_set2 := v_set2 || jsonb_build_object('phone2', v_new); end if;
      v_changed := v_changed || jsonb_build_array(jsonb_build_object('field', 'phone2', 'old', v_old, 'new', v_new));
    end if;
  end if;

  if p_payload ? 'addr' then
    v_new := trim(coalesce(p_payload->>'addr', ''));
    v_old := coalesce(v_row.addr, '');
    if v_new <> v_old then
      if length(v_new) < 5 then raise exception 'اكتب عنوان العميل'; end if;
      v_set := v_set || jsonb_build_object('addr', v_new);
      if v_oid is not null then v_set2 := v_set2 || jsonb_build_object('addr', v_new); end if;
      v_changed := v_changed || jsonb_build_array(jsonb_build_object('field', 'addr', 'old', v_old, 'new', v_new));
      v_notify := true;
    end if;
  end if;

  if p_payload ? 'price' then
    v_new := nullif(trim(coalesce(p_payload->>'price', '')), '');
    if v_new is null then v_new := '0'; end if;
    v_old := coalesce(v_row.price::text, '0');
    if coalesce(v_new::numeric, 0) <> coalesce(v_old::numeric, 0) then
      v_set := v_set || jsonb_build_object('price', v_new::numeric);
      if v_oid is not null then v_set2 := v_set2 || jsonb_build_object('price', v_new::numeric); end if;
      v_changed := v_changed || jsonb_build_array(jsonb_build_object('field', 'price', 'old', v_old, 'new', v_new));
      v_notify := true;
    end if;
  end if;

  if p_payload ? 'fee' then
    v_new := nullif(trim(coalesce(p_payload->>'fee', '')), '');
    if v_new is null then v_new := '0'; end if;
    v_old := coalesce(v_row.fee::text, '0');
    if coalesce(v_new::numeric, 0) <> coalesce(v_old::numeric, 0) then
      v_set := v_set || jsonb_build_object('fee', v_new::numeric);
      if v_oid is not null then v_set2 := v_set2 || jsonb_build_object('fee', v_new::numeric); end if;
      v_changed := v_changed || jsonb_build_array(jsonb_build_object('field', 'fee', 'old', v_old, 'new', v_new));
      v_notify := true;
    end if;
  end if;

  if p_payload ? 'comm' then
    v_new := nullif(trim(coalesce(p_payload->>'comm', '')), '');
    if v_new is null then v_new := '0'; end if;
    v_old := coalesce(v_row.comm::text, '0');
    if coalesce(v_new::numeric, 0) <> coalesce(v_old::numeric, 0) then
      v_set := v_set || jsonb_build_object('comm', v_new::numeric);
      if v_oid is not null then v_set2 := v_set2 || jsonb_build_object('comm', v_new::numeric); end if;
      v_changed := v_changed || jsonb_build_array(jsonb_build_object('field', 'comm', 'old', v_old, 'new', v_new));
    end if;
  end if;

  if p_payload ? 'note' then
    v_new := trim(coalesce(p_payload->>'note', ''));
    if v_scope = 'rest' then
      v_old := coalesce(v_row.note, '');
      if v_new <> v_old then
        v_set := v_set || jsonb_build_object('note', v_new);
        v_changed := v_changed || jsonb_build_array(jsonb_build_object('field', 'note', 'old', v_old, 'new', v_new));
      end if;
    else
      v_old := coalesce(v_row.notes, '');
      if v_new <> v_old then
        v_set := v_set || jsonb_build_object('notes', v_new);
        v_changed := v_changed || jsonb_build_array(jsonb_build_object('field', 'note', 'old', v_old, 'new', v_new));
      end if;
    end if;
  end if;

  if p_payload ? 'cap' then
    v_new := trim(coalesce(p_payload->>'cap', ''));
    if v_new = '' then
      v_new_cap := null;
    else
      v_new_cap := v_new::uuid;
    end if;
    if v_new_cap is distinct from v_old_cap then
      if v_new_cap is not null then
        select coalesce(p.name, '') into v_cap_name from public.profiles p where p.user_id = v_new_cap;
        select coalesce(nullif(split_part(coalesce(u.email, ''), '@', 1), ''), '') into v_cap_phone
          from auth.users u where u.id = v_new_cap;
      end if;
      if v_scope = 'rest' then
        v_set := v_set || jsonb_build_object('cap_id', v_new_cap, 'cap_name', coalesce(v_cap_name, ''), 'cap_phone', coalesce(v_cap_phone, ''));
      else
        v_set := v_set || jsonb_build_object('user_id', v_new_cap);
      end if;
      if v_oid is not null then
        if v_new_cap is null and not public.tayar_col_nullable('orders', 'user_id') then
          v_park := v_uid;
        else
          v_park := v_new_cap;
        end if;
        v_set2 := v_set2 || jsonb_build_object('user_id', v_park);
      end if;
      v_changed := v_changed || jsonb_build_array(jsonb_build_object(
        'field', 'cap',
        'old', coalesce((select p.name from public.profiles p where p.user_id = v_old_cap), ''),
        'new', coalesce(v_cap_name, '')));
      v_notify := true;
      v_cap_changed := true;
    end if;
  end if;

  if v_changed = '[]'::jsonb then
    return jsonb_build_object('ok', true, 'changed', '[]'::jsonb, 'nothing', true);
  end if;

  if v_set <> '{}'::jsonb then
    select string_agg(format('%I = %s', e.key,
             case when e.value = 'null'::jsonb then 'null' else quote_literal(e.value #>> '{}') end), ', ')
      into v_sql from jsonb_each(v_set) e;
    execute format('update public.%I set %s where id = $1', v_tbl, v_sql) using p_id;
  end if;

  if v_oid is not null and v_set2 <> '{}'::jsonb then
    select string_agg(format('%I = %s', e.key,
             case when e.value = 'null'::jsonb then 'null' else quote_literal(e.value #>> '{}') end), ', ')
      into v_sql from jsonb_each(v_set2) e;
    execute format('update public.orders set %s where id = $1', v_sql) using v_oid;
  end if;

  insert into public.order_edit_log (order_id, scope, field, old_value, new_value, edited_by, edited_by_name)
  select p_id, v_scope, x->>'field', coalesce(x->>'old', ''), coalesce(x->>'new', ''), v_uid, v_name
    from jsonb_array_elements(v_changed) x;

  if v_notify then
    v_ref := coalesce(v_oid, p_id);
    select string_agg(case t.k
             when 'phone' then 'رقم العميل'
             when 'phone2' then 'رقم تاني'
             when 'addr' then 'العنوان'
             when 'price' then 'سعر الطلب'
             when 'fee' then 'الشحن'
             when 'comm' then 'العمولة'
             when 'cap' then 'الكابتن'
             else t.k end, ' · ')
      into v_body from (select x->>'field' as k from jsonb_array_elements(v_changed) x) t;
    v_body := 'أوردر ' || p_id::text || ' · اتغير: ' || coalesce(v_body, '');
    if v_scope = 'rest' then
      select cap_id into v_new_cap from public.rest_orders where id = p_id;
    else
      select user_id into v_new_cap from public.orders where id = p_id;
    end if;
    if v_new_cap is not null and v_new_cap <> v_uid then
      insert into public.notifications (user_id, kind, title, body, order_ref, due_ts)
      values (v_new_cap, 'order_changed', 'بيانات الأوردر اتغيرت', v_body, v_ref, now());
    end if;
    if v_cap_changed and v_old_cap is not null and v_old_cap <> coalesce(v_new_cap, v_uid) then
      insert into public.notifications (user_id, kind, title, body, order_ref, due_ts)
      values (v_old_cap, 'order_reassigned', 'الأوردر اتشال منك', 'أوردر ' || p_id::text || ' اتنقل لكابتن تاني من الإدارة', v_ref, now());
    end if;
  end if;

  if v_scope = 'rest' then
    perform public.tayar_log(p_id, 'admin_edit', 'الإدارة', 'تعديل كامل على الأوردر');
  end if;

  return jsonb_build_object('ok', true, 'changed', v_changed);
end $function$;

create or replace function public.tayar_col_nullable(p_tbl text, p_col text)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select coalesce((
    select (c.is_nullable = 'YES')
      from information_schema.columns c
     where c.table_schema = 'public' and c.table_name = p_tbl and c.column_name = p_col
  ), true)
$$;

create or replace function public.tayar_admin_order_edits(p_scope text, p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path to 'public','auth'
as $function$
declare
  v_scope text := lower(coalesce(p_scope, 'own'));
begin
  if auth.uid() is null or not exists (select 1 from public.platform_admins where user_id = auth.uid()) then
    raise exception 'مش مصرح';
  end if;
  return jsonb_build_object('ok', true, 'edits', (
    select coalesce(jsonb_agg(to_jsonb(s) order by s.created_at desc), '[]'::jsonb)
    from (
      select id, order_id, scope, field, old_value, new_value, edited_by, edited_by_name, created_at
        from public.order_edit_log
       where scope = v_scope and order_id = p_id
       order by created_at desc
       limit 50
    ) s
  ));
end $function$;

grant execute on function public.tayar_admin_cap_list() to authenticated;
grant execute on function public.tayar_admin_order_get(text,bigint) to authenticated;
grant execute on function public.tayar_admin_order_full_edit(text,bigint,jsonb) to authenticated;
grant execute on function public.tayar_admin_order_edits(text,bigint) to authenticated;
grant execute on function public.tayar_has_col(text,text) to authenticated;
grant execute on function public.tayar_col_nullable(text,text) to authenticated;
