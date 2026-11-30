-- ============================================================================
-- Tayar · المكاتب والأدوار
-- (كابتن مستقل / كابتن تابع لمكتب / أدمن مكتب أو مطعم)
--
-- طريقة التشغيل:
--   Supabase Dashboard → SQL Editor → New query → الصق الملف كله → Run
--   الملف آمن: بيضيف جداول وأعمدة وسياسات ودوال بس،
--   ومش بيمسح ولا بيعدّل أي أوردر أو شيفت أو بروفايل موجود.
--
-- اللي بيتعمله:
--   1. جداول جديدة: offices / office_members / office_invites
--   2. عمود role في profiles (اختياري، للعرض) وعمود office_id في orders و shifts
--   3. دوال آمنة (security definer) للربط بكود دعوة ولإنشاء مكتب
--   4. سياسات Row Level Security: الأدمن بيشوف كباتنه وأوردراتهم بس،
--      والكابتن بيشوف بياناته هو بس زي ما كان
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) المكاتب (مطعم أو مكتب شحن)
-- ---------------------------------------------------------------------------
create table if not exists public.offices (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  kind          text not null default 'office' check (kind in ('office', 'restaurant')),
  phone         text,
  logo          text,
  owner_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  plan          text not null default 'trial' check (plan in ('trial', 'active', 'paused')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  max_captains  integer not null default 10,
  commission    jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2) الأعضاء: مين تابع لمين، وبأي دور
--    role = 'admin'  → يدير المكتب (يشوف كل الكباتن والأوردرات، يعمل أكواد دعوة)
--    role = 'captain'→ كابتن تابع للمكتب (أوردراته بتظهر للمكتب)
-- ---------------------------------------------------------------------------
create table if not exists public.office_members (
  id         uuid primary key default gen_random_uuid(),
  office_id  uuid not null references public.offices(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       text not null default 'captain' check (role in ('admin', 'captain')),
  status     text not null default 'active' check (status in ('active', 'removed')),
  invited_by uuid,
  joined_at  timestamptz not null default now(),
  unique (office_id, user_id)
);
create index if not exists office_members_user_idx   on public.office_members (user_id);
create index if not exists office_members_office_idx on public.office_members (office_id);

-- ---------------------------------------------------------------------------
-- 3) أكواد الدعوة
-- ---------------------------------------------------------------------------
create table if not exists public.office_invites (
  code       text primary key,
  office_id  uuid not null references public.offices(id) on delete cascade,
  role       text not null default 'captain' check (role in ('admin', 'captain')),
  created_by uuid not null default auth.uid(),
  max_uses   integer,
  uses       integer not null default 0,
  expires_at timestamptz,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists office_invites_office_idx on public.office_invites (office_id);

-- ---------------------------------------------------------------------------
-- 4) أعمدة على الجداول الموجودة
--    role في profiles: للعرض والتوجيه بس (مصدر الحقيقة هو office_members)
--    office_id في orders/shifts: عشان أوردرات الكابتن تفضل مرتبطة بالمكتب
--    حتى لو الكابتن خرج من المكتب بعد كده
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists role text not null default 'captain';

do $$ begin
  alter table public.profiles add constraint profiles_role_chk check (role in ('captain', 'admin'));
exception when others then null; end $$;

alter table public.orders add column if not exists office_id uuid references public.offices(id) on delete set null;
alter table public.shifts add column if not exists office_id uuid references public.offices(id) on delete set null;

create index if not exists orders_office_idx on public.orders (office_id);
create index if not exists shifts_office_idx on public.shifts (office_id);

-- ---------------------------------------------------------------------------
-- 5) دوال مساعدة
--    كلها security definer عشان تتجنب الـ recursion في سياسات RLS
-- ---------------------------------------------------------------------------

-- المكاتب اللي أنا عضو فيها (أي دور)
create or replace function public.tayar_my_office_ids()
returns setof uuid
language sql stable security definer set search_path = public as $$
  select office_id from office_members
  where user_id = auth.uid() and status = 'active';
$$;

-- المكاتب اللي أنا أدمن فيها
create or replace function public.tayar_my_admin_office_ids()
returns setof uuid
language sql stable security definer set search_path = public as $$
  select office_id from office_members
  where user_id = auth.uid() and role = 'admin' and status = 'active';
$$;

-- هل أنا أدمن المكتب ده؟
create or replace function public.tayar_is_office_admin(p_office uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from office_members
    where office_id = p_office and user_id = auth.uid()
      and role = 'admin' and status = 'active'
  );
$$;

-- كل الكباتن اللي تحت إداري (في كل المكاتب اللي أنا أدمنها)
create or replace function public.tayar_captain_ids()
returns setof uuid
language sql stable security definer set search_path = public as $$
  select m2.user_id
  from office_members m1
  join office_members m2 on m2.office_id = m1.office_id and m2.status = 'active'
  where m1.user_id = auth.uid() and m1.role = 'admin' and m1.status = 'active';
$$;

-- ---------------------------------------------------------------------------
-- 6) إنشاء مكتب (المستخدم بيبقى أدمن فيه على طول)
-- ---------------------------------------------------------------------------
create or replace function public.tayar_create_office(p_name text, p_kind text default 'office')
returns json
language plpgsql security definer set search_path = public as $$
declare
  v_id   uuid;
  v_name text := trim(coalesce(p_name, ''));
  v_kind text := case when p_kind = 'restaurant' then 'restaurant' else 'office' end;
begin
  if auth.uid() is null then
    return json_build_object('ok', false, 'error', 'لازم تسجل دخول الأول');
  end if;
  if length(v_name) < 2 then
    return json_build_object('ok', false, 'error', 'اكتب اسم المكتب أو المطعم');
  end if;

  insert into offices (name, kind, owner_id)
  values (v_name, v_kind, auth.uid())
  returning id into v_id;

  insert into office_members (office_id, user_id, role, status)
  values (v_id, auth.uid(), 'admin', 'active')
  on conflict (office_id, user_id) do update
    set role = 'admin', status = 'active';

  update profiles set role = 'admin' where user_id = auth.uid();

  return json_build_object('ok', true, 'office_id', v_id, 'name', v_name, 'kind', v_kind);
end $$;

-- ---------------------------------------------------------------------------
-- 7) الربط بكود دعوة (الكابتن أو أدمن تاني)
-- ---------------------------------------------------------------------------
create or replace function public.tayar_join_office(p_code text)
returns json
language plpgsql security definer set search_path = public as $$
declare
  v_code    text := upper(trim(coalesce(p_code, '')));
  v_office  uuid;
  v_role    text;
  v_max     integer;
  v_uses    integer;
  v_exp     timestamptz;
  v_active  boolean;
  v_name    text;
  v_limit   integer;
  v_count   integer;
  v_already boolean;
begin
  if auth.uid() is null then
    return json_build_object('ok', false, 'error', 'لازم تسجل دخول الأول');
  end if;
  if v_code = '' then
    return json_build_object('ok', false, 'error', 'اكتب الكود');
  end if;

  select office_id, role, max_uses, uses, expires_at, active
    into v_office, v_role, v_max, v_uses, v_exp, v_active
  from office_invites where code = v_code;

  if v_office is null then
    return json_build_object('ok', false, 'error', 'الكود غلط، اتأكد من الحروف');
  end if;
  if not v_active then
    return json_build_object('ok', false, 'error', 'الكود ده متوقف');
  end if;
  if v_exp is not null and v_exp < now() then
    return json_build_object('ok', false, 'error', 'الكود ده انتهت صلاحيته');
  end if;
  if v_max is not null and v_uses >= v_max then
    return json_build_object('ok', false, 'error', 'الكود ده خلصت عدد استخداماته');
  end if;

  select name into v_name from offices where id = v_office;
  select max_captains into v_limit from offices where id = v_office;

  select exists (
    select 1 from office_members
    where office_id = v_office and user_id = auth.uid() and status = 'active'
  ) into v_already;

  if not v_already and v_role = 'captain' then
    select count(*) into v_count
    from office_members
    where office_id = v_office and role = 'captain' and status = 'active';
    if v_limit is not null and v_count >= v_limit then
      return json_build_object('ok', false, 'error', 'المكتب وصل للحد الأقصى من الكباتن (' || v_limit || ')');
    end if;
  end if;

  insert into office_members (office_id, user_id, role, status, joined_at)
  values (v_office, auth.uid(), v_role, 'active', now())
  on conflict (office_id, user_id) do update
    set status = 'active', role = excluded.role, joined_at = now();

  if not v_already then
    update office_invites set uses = uses + 1 where code = v_code;
  end if;

  update profiles
     set role = case when v_role = 'admin' then 'admin' else coalesce(role, 'captain') end
   where user_id = auth.uid();

  return json_build_object('ok', true, 'office_id', v_office, 'name', v_name, 'role', v_role, 'already', v_already);
end $$;

-- ---------------------------------------------------------------------------
-- 8) فك الربط (الكابتن بيخرج من المكتب، بياناته القديمة بتفضل زي ما هي)
-- ---------------------------------------------------------------------------
create or replace function public.tayar_leave_office(p_office uuid)
returns json
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    return json_build_object('ok', false, 'error', 'لازم تسجل دخول الأول');
  end if;

  update office_members
     set status = 'removed'
   where office_id = p_office and user_id = auth.uid();

  update profiles
     set role = case when exists (
           select 1 from office_members
           where user_id = auth.uid() and role = 'admin' and status = 'active'
         ) then 'admin' else 'captain' end
   where user_id = auth.uid();

  return json_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------------------
-- 9) مزامنة profiles.role مع العضوية (للعرض والتوجيه بس)
-- ---------------------------------------------------------------------------
create or replace function public.tayar_sync_profile_role()
returns trigger
language plpgsql security definer set search_path = public as $$
declare v_user uuid;
begin
  if tg_op = 'DELETE' then v_user := old.user_id; else v_user := new.user_id; end if;
  update profiles
     set role = case when exists (
           select 1 from office_members
           where user_id = v_user and role = 'admin' and status = 'active'
         ) then 'admin' else 'captain' end
   where user_id = v_user;
  return null;
end $$;

drop trigger if exists tayar_sync_profile_role_trg on public.office_members;
create trigger tayar_sync_profile_role_trg
after insert or update or delete on public.office_members
for each row execute function public.tayar_sync_profile_role();

-- ---------------------------------------------------------------------------
-- 10) صلاحيات التنفيذ
-- ---------------------------------------------------------------------------
grant execute on function public.tayar_my_office_ids()          to authenticated;
grant execute on function public.tayar_my_admin_office_ids()    to authenticated;
grant execute on function public.tayar_is_office_admin(uuid)    to authenticated;
grant execute on function public.tayar_captain_ids()            to authenticated;
grant execute on function public.tayar_create_office(text, text) to authenticated;
grant execute on function public.tayar_join_office(text)        to authenticated;
grant execute on function public.tayar_leave_office(uuid)       to authenticated;

grant select, insert, update, delete on public.offices        to authenticated;
grant select, insert, update, delete on public.office_members to authenticated;
grant select, insert, update, delete on public.office_invites to authenticated;

-- ---------------------------------------------------------------------------
-- 11) Row Level Security
--     مهم: الجداول القديمة (orders / shifts / profiles) عندها سياساتها بالفعل.
--     اللي بنضيفه هنا سياسات إضافية بتتضاف (OR) لسياساتك الحالية،
--     فالكابتن المستقل بيفضل شايف بياناته لوحده زي ما هو.
-- ---------------------------------------------------------------------------

alter table public.offices        enable row level security;
alter table public.office_members enable row level security;
alter table public.office_invites enable row level security;

-- offices
drop policy if exists tayar_offices_read on public.offices;
create policy tayar_offices_read on public.offices
  for select to authenticated
  using (id in (select public.tayar_my_office_ids()) or owner_id = auth.uid());

drop policy if exists tayar_offices_insert on public.offices;
create policy tayar_offices_insert on public.offices
  for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists tayar_offices_update on public.offices;
create policy tayar_offices_update on public.offices
  for update to authenticated
  using (id in (select public.tayar_my_admin_office_ids()))
  with check (id in (select public.tayar_my_admin_office_ids()));

drop policy if exists tayar_offices_delete on public.offices;
create policy tayar_offices_delete on public.offices
  for delete to authenticated
  using (owner_id = auth.uid());

-- office_members
drop policy if exists tayar_members_read on public.office_members;
create policy tayar_members_read on public.office_members
  for select to authenticated
  using (user_id = auth.uid() or office_id in (select public.tayar_my_office_ids()));

drop policy if exists tayar_members_insert on public.office_members;
create policy tayar_members_insert on public.office_members
  for insert to authenticated
  with check (office_id in (select public.tayar_my_admin_office_ids()));

drop policy if exists tayar_members_update on public.office_members;
create policy tayar_members_update on public.office_members
  for update to authenticated
  using (office_id in (select public.tayar_my_admin_office_ids()))
  with check (office_id in (select public.tayar_my_admin_office_ids()));

drop policy if exists tayar_members_delete on public.office_members;
create policy tayar_members_delete on public.office_members
  for delete to authenticated
  using (office_id in (select public.tayar_my_admin_office_ids()));

-- office_invites: الأدمن بس
drop policy if exists tayar_invites_read on public.office_invites;
create policy tayar_invites_read on public.office_invites
  for select to authenticated
  using (office_id in (select public.tayar_my_admin_office_ids()));

drop policy if exists tayar_invites_insert on public.office_invites;
create policy tayar_invites_insert on public.office_invites
  for insert to authenticated
  with check (office_id in (select public.tayar_my_admin_office_ids()));

drop policy if exists tayar_invites_update on public.office_invites;
create policy tayar_invites_update on public.office_invites
  for update to authenticated
  using (office_id in (select public.tayar_my_admin_office_ids()))
  with check (office_id in (select public.tayar_my_admin_office_ids()));

drop policy if exists tayar_invites_delete on public.office_invites;
create policy tayar_invites_delete on public.office_invites
  for delete to authenticated
  using (office_id in (select public.tayar_my_admin_office_ids()));

-- orders / shifts / profiles: المكتب بيقرأ أوردرات وشفتات كباتنه (قراءة بس، مش تعديل)
-- ملفوفة في DO عشان لو جدول مش متوقع مايكسرش باقي الملف
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'orders' and column_name = 'user_id') then
    execute $p$drop policy if exists tayar_orders_office_read on public.orders$p$;
    execute $p$create policy tayar_orders_office_read on public.orders
      for select to authenticated
      using (office_id in (select public.tayar_my_admin_office_ids())
             or user_id in (select public.tayar_captain_ids()))$p$;
  end if;

  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'shifts' and column_name = 'user_id') then
    execute $p$drop policy if exists tayar_shifts_office_read on public.shifts$p$;
    execute $p$create policy tayar_shifts_office_read on public.shifts
      for select to authenticated
      using (office_id in (select public.tayar_my_admin_office_ids())
             or user_id in (select public.tayar_captain_ids()))$p$;
  end if;

  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'profiles' and column_name = 'user_id') then
    execute $p$drop policy if exists tayar_profiles_office_read on public.profiles$p$;
    execute $p$create policy tayar_profiles_office_read on public.profiles
      for select to authenticated
      using (user_id in (select public.tayar_captain_ids()))$p$;
  end if;
end $$;

-- ============================================================================
-- للتأكد إن كل حاجة اتظبطت (اختياري):
--   select tablename, policyname from pg_policies
--    where tablename in ('offices','office_members','office_invites','orders','shifts','profiles')
--    order by tablename;
-- ============================================================================
