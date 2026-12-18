BEGIN;
-- Run within a rollback-only transaction. No email or network actions.
insert into auth.users(id,raw_user_meta_data) values
 ('d5abc110-1111-4111-a111-111111111111','{"workspace_name":"Pilot QA A"}'),
 ('d5abc110-1111-4111-a111-111111111112','{"workspace_name":"Pilot QA B"}'),
 ('d5abc110-1111-4111-a111-111111111113','{}');
insert into public.memberships(organization_id,user_id,role) select organization_id,'d5abc110-1111-4111-a111-111111111113','consultant' from public.memberships where user_id='d5abc110-1111-4111-a111-111111111111';
set local role authenticated;
set local request.jwt.claim.sub='d5abc110-1111-4111-a111-111111111111';
insert into public.products(organization_id,name,unit_price) select organization_id,'QA Oak',2000 from public.memberships where user_id=auth.uid();
set local request.jwt.claim.sub='d5abc110-1111-4111-a111-111111111113';
insert into public.leads(organization_id,business_name,phone,created_by) select organization_id,'QA','0000000000',auth.uid() from public.memberships where user_id=auth.uid();
insert into public.pilot_requests(organization_id,lead_id,product_id,reason,channel,source,review_by,confirmed)
 select l.organization_id,l.id,p.id,'Promotion','Call','In store',current_date+10,true from public.leads l join public.products p using(organization_id);
do $$begin if (select count(*) from public.pilot_queue where readiness='Waiting')<>1 then raise exception 'queue missing';end if;
begin update public.pilot_requests set state='Reached'; raise exception 'early callback allowed'; exception when raise_exception then if sqlerrm<>'Refresh before contact' then raise;end if; end;
update public.products set promo_price=500 where name='QA Oak'; if found then raise exception 'consultant changed price'; end if;end$$;
set local request.jwt.claim.sub='d5abc110-1111-4111-a111-111111111112';
do $$begin if exists(select from public.pilot_queue) or exists(select from public.pilot_requests) then raise exception 'cross tenant';end if; end$$;
set local request.jwt.claim.sub='d5abc110-1111-4111-a111-111111111111';
update public.products set promo_price=1500,promo_start=current_date,promo_end=current_date+5 where name='QA Oak';
do $$begin if not exists(select from public.pilot_queue where readiness='Ready' and price=1500) then raise exception 'price';end if;end$$;
insert into public.pilot_events(organization_id,lead_id,kind) select organization_id,id,'Complaint' from public.leads;
do $$begin if not exists(select from public.pilot_queue where readiness='Paused') then raise exception 'pause';end if;end$$;
insert into public.pilot_events(organization_id,lead_id,kind) select organization_id,id,'Resolved' from public.leads;
do $$begin if not exists(select from public.pilot_queue where readiness='Reconfirm') or exists(select from public.pilot_queue where readiness='Ready') then raise exception 'resolution did not require fresh permission';end if;end$$;
insert into public.pilot_requests(organization_id,lead_id,product_id,reason,channel,source,review_by,confirmed)
 select l.organization_id,l.id,p.id,'Promotion','Call','In store',current_date+10,true from public.leads l join public.products p using(organization_id);
update public.pilot_requests set state='Reached' where state='Open';
insert into public.pilot_requests(organization_id,lead_id,product_id,reason,channel,source,review_by,confirmed)
 select l.organization_id,l.id,p.id,'Promotion','WhatsApp','Phone',current_date+10,true from public.leads l join public.products p using(organization_id);
update public.leads set phone='0000000001' where business_name='QA';
do $$begin if not exists(select from public.pilot_queue where readiness='Reconfirm') then raise exception 'number';end if;end$$;
insert into public.pilot_requests(organization_id,lead_id,product_id,reason,channel,source,review_by,confirmed)
 select l.organization_id,l.id,p.id,'Price drop','Call','Phone',current_date+10,true from public.leads l join public.products p using(organization_id);
insert into public.pilot_events(organization_id,lead_id,product_id,kind,amount) select organization_id,lead_id,product_id,'Sale',1500 from public.pilot_requests where state='Open';
do $$begin if not exists(select from public.pilot_queue where readiness='Purchased') then raise exception 'sale';end if;end$$;
insert into public.pilot_events(organization_id,lead_id,kind) select organization_id,id,'Stop contact' from public.leads;
do $$begin
begin insert into public.pilot_requests(organization_id,lead_id,product_id,reason,channel,source,review_by,confirmed)
 select l.organization_id,l.id,p.id,'Promotion','Call','Phone',current_date+10,true from public.leads l join public.products p using(organization_id);
 raise exception 'allowed after stop'; exception when raise_exception then if sqlerrm not like 'Check date%' then raise;end if;end;
end$$;
insert into public.pilot_goals(organization_id,target) select organization_id,20 from public.memberships where user_id=auth.uid() on conflict(organization_id,user_id) do update set target=excluded.target;
select 'passed' as retail_checks;
insert into public.pilot_identity(alias) values ('PilotQA_d5abc110');
do $$begin if exists(select from public.pilot_board where handle='PilotQA_d5abc110') then raise exception 'private alias';end if;end$$;
update public.pilot_identity set listed=true where user_id=auth.uid();
set local request.jwt.claim.sub='d5abc110-1111-4111-a111-111111111112';
do $$begin
if exists(select from public.pilot_identity where alias='PilotQA_d5abc110') then raise exception 'profile leak';end if;
if not exists(select from public.pilot_board where handle='PilotQA_d5abc110' and weekly=1 and xp=10) then raise exception 'rank missing';end if;
end$$;
select 'passed' as rank_checks;
ROLLBACK;
