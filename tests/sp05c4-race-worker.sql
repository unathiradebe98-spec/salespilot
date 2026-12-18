-- Execute from TWO independent connections on isolated SP-04 staging only.
-- Both use the same fictional account, workspace and email. One creates, one
-- receives the duplicate exception. The winner holds its lock for 2 seconds.
begin;
set local role authenticated;
set local request.jwt.claim.sub='c4050000-0000-4000-8000-000000000003';
select set_config('sp05c4.race_started',clock_timestamp()::text,true);
do $$
declare workspace uuid;
begin
 select organization_id into strict workspace from public.memberships where user_id=auth.uid();
 begin
   perform public.pilot_create_customer(workspace,'SP05C4 race',null,'sp05c4-race@example.test');
   perform set_config('sp05c4.race_result','created',true);
   perform pg_sleep(2);
 exception when unique_violation then
   perform set_config('sp05c4.race_result','duplicate',true);
 end;
end $$;
select current_setting('sp05c4.race_result') as result, pg_backend_pid() as backend_pid,
 current_setting('sp05c4.race_started')::timestamptz as started_at,clock_timestamp() as completed_at;
commit;
