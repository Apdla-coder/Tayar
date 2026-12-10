create table if not exists public.login_change_log(
  id bigserial primary key,
  user_id uuid not null,
  old_login text,
  new_login text not null,
  by_uid uuid,
  at timestamptz not null default now()
);

alter table public.login_change_log enable row level security;

create or replace function public.tayar_login_norm(p_login text)
returns text
language plpgsql
immutable
as $fn$
declare
  v text;
begin
  v := regexp_replace(btrim(coalesce(p_login, '')), '\s+', '', 'g');
  if v = '' then
    return null;
  end if;
  if position('@' in v) > 0 then
    if v !~* '^[^@]+@[^@]+\.[^@]{2,}$' then
      return null;
    end if;
    return lower(v);
  end if;
  v := regexp_replace(v, '\D', '', 'g');
  if left(v, 4) = '0020' then
    v := substr(v, 5);
  elsif left(v, 2) = '20' and length(v) = 12 then
    v := substr(v, 3);
  end if;
  if length(v) = 10 and left(v, 1) = '1' then
    v := '0' || v;
  end if;
  if v !~ '^01[0125][0-9]{8}$' then
    return null;
  end if;
  return v || '@phone.tayar.app';
end $fn$;

create or replace function public.tayar_admin_login_get(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_email text;
  v_phone text;
begin
  if auth.uid() is null or not exists (select 1 from public.platform_admins where user_id = auth.uid()) then
    raise exception 'مش مصرح';
  end if;
  if p_user is null then
    raise exception 'اختار الحساب الأول';
  end if;
  select u.email into v_email from auth.users u where u.id = p_user;
  if v_email is null then
    raise exception 'الحساب مش موجود';
  end if;
  select p.cfg ->> 'phone' into v_phone from public.profiles p where p.user_id = p_user;
  return jsonb_build_object(
    'login', case when v_email like '%@phone.tayar.app' then split_part(v_email, '@', 1) else v_email end,
    'email', v_email,
    'kind', case when v_email like '%@phone.tayar.app' then 'phone' else 'email' end,
    'phone', v_phone
  );
end $fn$;

create or replace function public.tayar_admin_login_set(p_user uuid, p_login text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_old text;
  v_new text;
  v_kind text;
  v_old_phone text;
  v_keep text;
begin
  if auth.uid() is null or not exists (select 1 from public.platform_admins where user_id = auth.uid()) then
    raise exception 'مش مصرح';
  end if;
  if p_user is null then
    raise exception 'اختار الحساب الأول';
  end if;
  select u.email into v_old from auth.users u where u.id = p_user;
  if v_old is null then
    raise exception 'الحساب مش موجود';
  end if;
  v_new := public.tayar_login_norm(p_login);
  if v_new is null then
    raise exception 'اكتب إيميل صح أو رقم موبايل مصري صح';
  end if;
  if lower(v_old) = v_new then
    raise exception 'ده نفس حساب الدخول الحالي';
  end if;
  if exists (select 1 from auth.users u where lower(u.email) = v_new and u.id <> p_user) then
    raise exception 'فيه حساب تاني داخل بنفس البيانات دي';
  end if;
  v_kind := case when v_new like '%@phone.tayar.app' then 'phone' else 'email' end;
  v_old_phone := case when v_old like '%@phone.tayar.app' then split_part(v_old, '@', 1) else null end;
  v_keep := case when v_kind = 'phone' then split_part(v_new, '@', 1) else v_old_phone end;
  if v_keep is not null then
    begin
      update public.profiles p
         set cfg = coalesce(p.cfg, '{}'::jsonb) || jsonb_build_object('phone', v_keep)
       where p.user_id = p_user;
      if not found then
        insert into public.profiles (user_id, cfg) values (p_user, jsonb_build_object('phone', v_keep));
      end if;
    exception when others then null;
    end;
  end if;
  begin
    update auth.users u
       set email = v_new,
           email_confirmed_at = coalesce(u.email_confirmed_at, now()),
           updated_at = now()
     where u.id = p_user;
  exception when unique_violation then
    raise exception 'فيه حساب تاني داخل بنفس البيانات دي';
  end;
  begin
    execute 'update auth.identities set identity_data = coalesce(identity_data, ''{}''::jsonb) || jsonb_build_object(''email'', $2), provider_id = $2, updated_at = now() where user_id = $1 and provider = ''email'''
      using p_user, v_new;
  exception when others then null;
  end;
  begin
    execute 'update auth.users set email_change = '''', email_change_token_new = '''' where id = $1'
      using p_user;
  exception when others then null;
  end;
  insert into public.login_change_log (user_id, old_login, new_login, by_uid)
  values (p_user, v_old, v_new, auth.uid());
  return jsonb_build_object(
    'ok', true,
    'login', case when v_kind = 'phone' then split_part(v_new, '@', 1) else v_new end,
    'email', v_new,
    'kind', v_kind,
    'old_login', case when v_old like '%@phone.tayar.app' then split_part(v_old, '@', 1) else v_old end
  );
end $fn$;

grant execute on function public.tayar_login_norm(text) to authenticated;
grant execute on function public.tayar_admin_login_get(uuid) to authenticated;
grant execute on function public.tayar_admin_login_set(uuid, text) to authenticated;
