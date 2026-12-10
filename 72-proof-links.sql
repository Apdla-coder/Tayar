update storage.buckets set public = false where id = 'returns';

create or replace function public.tayar_proof_path(p text)
returns text
language sql
immutable
as $$
  select nullif(regexp_replace(regexp_replace(trim(coalesce(p, '')), '^.*/returns/', ''), '[?#].*$', ''), '')
$$;

create or replace function public.tayar_can_see_proof(p text)
returns boolean
language plpgsql
security definer
set search_path to 'public', 'auth'
as $function$
declare
  u uuid := auth.uid();
  v text := public.tayar_proof_path(p);
  d text;
begin
  if u is null or v is null or v = '' then
    return false;
  end if;
  d := split_part(v, '/', 1);
  if d = u::text or d = u::text || 'cap' then
    return true;
  end if;
  if public.tayar_is_platform_admin() then
    return true;
  end if;
  if exists (select 1 from public.rest_orders r
              where r.cap_id = u
                and (public.tayar_proof_path(r.done_proof_url) = v
                     or public.tayar_proof_path(r.proof_url) = v
                     or public.tayar_proof_path(r.problem_proof_url) = v)) then
    return true;
  end if;
  if exists (select 1 from public.rest_orders r
              where (public.tayar_proof_path(r.done_proof_url) = v
                     or public.tayar_proof_path(r.proof_url) = v
                     or (public.tayar_proof_path(r.problem_proof_url) = v and r.escalated_to_office))
                and (exists (select 1 from public.office_members om
                              where om.office_id = r.office_id
                                and om.user_id = u
                                and om.status = 'active')
                     or exists (select 1 from public.offices o
                                 where o.id = r.office_id
                                   and o.owner_id = u))) then
    return true;
  end if;
  return false;
end $function$;

do $do$
declare
  p record;
begin
  for p in select policyname from pg_policies
            where schemaname = 'storage'
              and tablename = 'objects'
              and policyname not in ('tayar_proof_read', 'tayar_proof_upload', 'tayar_proof_del')
              and (coalesce(qual, '') like '%returns%' or coalesce(with_check, '') like '%returns%')
  loop
    execute format('drop policy %I on storage.objects', p.policyname);
  end loop;
end $do$;

drop policy if exists tayar_proof_read on storage.objects;
create policy tayar_proof_read on storage.objects
  for select to authenticated
  using (bucket_id = 'returns' and public.tayar_can_see_proof(name));

drop policy if exists tayar_proof_upload on storage.objects;
create policy tayar_proof_upload on storage.objects
  for insert to authenticated
  with check (bucket_id = 'returns'
              and split_part(name, '/', 1) in (auth.uid()::text, auth.uid()::text || 'cap'));

drop policy if exists tayar_proof_del on storage.objects;
create policy tayar_proof_del on storage.objects
  for delete to authenticated
  using (bucket_id = 'returns'
         and split_part(name, '/', 1) in (auth.uid()::text, auth.uid()::text || 'cap'));

update public.rest_orders
   set done_proof_url = public.tayar_proof_path(done_proof_url)
 where done_proof_url is not null
   and done_proof_url like '%/returns/%';

update public.rest_orders
   set problem_proof_url = public.tayar_proof_path(problem_proof_url)
 where problem_proof_url is not null
   and problem_proof_url like '%/returns/%';

update public.rest_orders
   set proof_url = public.tayar_proof_path(proof_url)
 where proof_url is not null
   and proof_url like '%/returns/%';
