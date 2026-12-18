BEGIN;
-- Existing staging only, isolated synthetic accounts and contacts. Roll back.
insert into auth.users(id,raw_user_meta_data) values
 ('c4050000-0000-4000-8000-000000000001','{"workspace_name":"SP05C4 Fictional A"}'),
 ('c4050000-0000-4000-8000-000000000002','{"workspace_name":"SP05C4 Fictional B"}');
select set_config('sp05c4.org_a',(select organization_id::text from public.memberships where user_id='c4050000-0000-4000-8000-000000000001'),true);
select set_config('sp05c4.org_b',(select organization_id::text from public.memberships where user_id='c4050000-0000-4000-8000-000000000002'),true);

set local role authenticated;
set local request.jwt.claim.sub='c4050000-0000-4000-8000-000000000001';
insert into public.leads(organization_id,business_name,phone,email,created_by)
select current_setting('sp05c4.org_a')::uuid,'QA '||lpad(i::text,5,'0'),'00000'||lpad(i::text,5,'0'),
 'qa'||lpad(i::text,5,'0')||'@example.test',auth.uid()
from generate_series(1,1505) i;
insert into public.leads(organization_id,business_name,phone,email,created_by) values
 (current_setting('sp05c4.org_a')::uuid,'QA 00040','000 999 7766','tied@example.test',auth.uid()),
 (current_setting('sp05c4.org_a')::uuid,'QA 100%_[literal]','000 999 7777','literal@example.test',auth.uid());

do $$
declare
 a uuid:=current_setting('sp05c4.org_a')::uuid;
 b uuid:=current_setting('sp05c4.org_b')::uuid;
 after_name text:=null;
 after_id uuid:=null;
 seen uuid[]:='{}';
 found record;
 n int;
 loops int:=0;
 created uuid;
begin
 -- Cursor is deterministic even with duplicate names; every page is bounded.
 loop
   loops:=loops+1;
   if loops>40 then raise exception 'Cursor loop did not terminate'; end if;
   n:=0;
   for found in select * from public.pilot_customer_page(a,'',after_name,after_id,40) limit 40 loop
     if found.id=any(seen) then raise exception 'Duplicate page row'; end if;
     seen:=array_append(seen,found.id); n:=n+1;
     after_name:=found.business_name; after_id:=found.id;
   end loop;
   exit when n<40;
 end loop;
 if cardinality(seen)<>1507 then raise exception 'Pagination lost records: %',cardinality(seen); end if;
 if (select count(*) from public.pilot_customer_page(a,'',null,null,40))<>41 then raise exception 'Expected 40 + one lookahead'; end if;
 if (select count(*) from public.pilot_customer_page(a,'QA 01505',null,null,40))<>1 then raise exception 'Search does not reach record beyond 1000'; end if;
 if (select count(*) from public.pilot_customer_page(a,'100%_[LITERAL] 000 999',null,null,40))<>1 then raise exception 'Literal combined name and phone search failed'; end if;
 if (select count(*) from public.pilot_customer_page(a,'%',null,null,40))<>1 then raise exception 'Percent treated as wildcard'; end if;
 if not exists(select 1 from public.pilot_customer_page(a,'QA 01505',null,null,40) p
   where phone_tail='1505' and email_domain is null and has_phone and not(to_jsonb(p) ? 'phone') and not(to_jsonb(p) ? 'email')) then raise exception 'Masked projection incorrect'; end if;
 begin
   perform public.pilot_customer_page(a,'',null,null,101);
   raise exception 'Unbounded page accepted';
 exception when invalid_parameter_value then null; end;
 begin
   perform public.pilot_customer_page(a,'','QA 00040',null,40);
   raise exception 'Partial cursor accepted';
 exception when invalid_parameter_value then null; end;
 begin
   perform public.pilot_customer_page(b,'',null,null,40);
   raise exception 'Other workspace page allowed';
 exception when insufficient_privilege then null; end;
 begin
   perform public.pilot_create_customer(b,'Unauthorized',null,'blocked@example.test');
   raise exception 'Other workspace create allowed';
 exception when insufficient_privilege then null; end;
 -- Existing contact is beyond the old directory limit, not in any picker.
 begin
   perform public.pilot_create_customer(a,'Duplicate phone','+27 000001505',null);
   raise exception 'Phone duplicate accepted';
 exception when unique_violation then null; end;
 begin
   perform public.pilot_create_customer(a,'Duplicate prefix','0027 000001505',null);
   raise exception '0027 duplicate accepted';
 exception when unique_violation then null; end;
 begin
   perform public.pilot_create_customer(a,'Duplicate email',null,' QA01505@EXAMPLE.TEST ');
   raise exception 'Email duplicate accepted';
 exception when unique_violation then null; end;
 begin
   perform public.pilot_create_customer(a,'No contact',null,null);
   raise exception 'Missing contact accepted';
 exception when invalid_parameter_value then null; end;
 created:=public.pilot_create_customer(a,' QA new ',null,' new@example.test ');
 if not exists(select 1 from public.leads l where id=created and organization_id=a and created_by=auth.uid() and business_name='QA new' and email='new@example.test') then
   raise exception 'Create result, identity or trim incorrect';
 end if;
 if not exists(select 1 from public.pilot_customer_page(a,'QA new',null,null,40) p where id=created and not has_phone and phone_tail is null and email_domain='example.test') then raise exception 'Email-only picker projection incorrect'; end if;
 -- Legacy writers may already have duplicate records. Do not introduce a
 -- global uniqueness rule that breaks existing suppression regression tests.
 insert into public.leads(organization_id,business_name,email,created_by)
 values(a,'QA legacy duplicate','new@example.test',auth.uid());
end $$;

set local request.jwt.claim.sub='c4050000-0000-4000-8000-000000000002';
do $$
declare a uuid:=current_setting('sp05c4.org_a')::uuid;
 b uuid:=current_setting('sp05c4.org_b')::uuid;
begin
 if (select count(*) from public.pilot_customer_page(b,'',null,null,40))<>0 then raise exception 'Cross-workspace visibility'; end if;
 perform public.pilot_create_customer(b,'Independent duplicate',null,'qa01505@example.test');
 if (select count(*) from public.pilot_customer_page(b,'Independent',null,null,40))<>1 then raise exception 'Cross-workspace duplicate check incorrectly blocked'; end if;
 begin
   perform public.pilot_customer_page(a,'',null,null,40);
   raise exception 'Other workspace page allowed';
 exception when insufficient_privilege then null; end;
end $$;

reset role;
delete from public.memberships where user_id='c4050000-0000-4000-8000-000000000002' and organization_id=current_setting('sp05c4.org_b')::uuid;
set local role authenticated;
do $$begin
 begin
   perform public.pilot_customer_page(current_setting('sp05c4.org_b')::uuid,'',null,null,40);
   raise exception 'Removed member can read';
 exception when insufficient_privilege then null; end;
 begin
   perform public.pilot_create_customer(current_setting('sp05c4.org_b')::uuid,'Revoked',null,'revoked@example.test');
   raise exception 'Removed member can create';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$begin
 if has_function_privilege('anon','public.pilot_customer_page(uuid,text,text,uuid,integer)','EXECUTE')
 or has_function_privilege('anon','public.pilot_create_customer(uuid,text,text,text)','EXECUTE') then raise exception 'Anonymous execution granted'; end if;
 if exists(select 1 from pg_proc where oid in ('public.pilot_customer_page(uuid,text,text,uuid,integer)'::regprocedure,'public.pilot_create_customer(uuid,text,text,text)'::regprocedure) and prosecdef) then raise exception 'RPC bypasses RLS'; end if;
end $$;
set local role authenticated;
set local request.jwt.claim.sub='c4050000-0000-4000-8000-000000000001';
with baseline as (
  select id,business_name,phone,email from public.leads
  where organization_id=current_setting('sp05c4.org_a')::uuid order by business_name,id limit 1000
), candidate as (
  select * from public.pilot_customer_page(current_setting('sp05c4.org_a')::uuid,'',null,null,40)
)
select 'passed' as sp05c4_directory_contract,1507 as paged_records,
 (select count(*) from baseline) as baseline_rows,
 (select octet_length(json_agg(b)::text) from baseline b) as baseline_json_bytes,
 (select count(*) from candidate) as page_rows_including_lookahead,
 (select octet_length(json_agg(c)::text) from candidate c) as page_json_bytes;
reset role;
ROLLBACK;
