-- Only removes the exact marked synthetic fixture created by race-setup.
-- Refuse cleanup if the workspace contains any nonfixture membership/lead.
begin;
do $$
declare fixture constant uuid:='c4050000-0000-4000-8000-000000000003';
 workspace uuid;
begin
 if not exists(select 1 from auth.users where id=fixture and raw_user_meta_data->>'sp05c4_fixture'='20261218') then
   raise exception 'Race marker not present; no cleanup performed';
 end if;
 select organization_id into strict workspace from public.memberships where user_id=fixture;
 if exists(select 1 from public.memberships where organization_id=workspace and user_id<>fixture)
 or exists(select 1 from public.leads where organization_id=workspace and (created_by is distinct from fixture or email is distinct from 'sp05c4-race@example.test' or business_name is distinct from 'SP05C4 race')) then
   raise exception 'Unexpected rows; no cleanup performed';
 end if;
 delete from public.organizations where id=workspace;
 delete from auth.users where id=fixture and raw_user_meta_data->>'sp05c4_fixture'='20261218';
end $$;
select 'race fixture removed' as result;
commit;
