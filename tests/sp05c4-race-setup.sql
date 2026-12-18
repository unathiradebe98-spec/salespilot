-- Run ONLY against isolated, existing SP-04 staging. Requires privileged QA.
-- This creates one synthetic account/workspace for a two-session rehearsal.
-- Run sp05c4-race-cleanup.sql after both workers have finished.
begin;
insert into auth.users(id,raw_user_meta_data) values
 ('c4050000-0000-4000-8000-000000000003','{"workspace_name":"SP05C4 Race Fictional","sp05c4_fixture":"20261218"}');
do $$begin
 if (select count(*) from public.memberships where user_id='c4050000-0000-4000-8000-000000000003')<>1 then raise exception 'Expected exactly one race workspace'; end if;
end $$;
select 'race fixture prepared' as result;
commit;
