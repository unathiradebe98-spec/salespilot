BEGIN;
-- Fictional contacts only. Run against isolated staging; transaction rolls back.
insert into auth.users(id,raw_user_meta_data) values
 ('89ae1904-6df7-49bd-85a0-000000000001','{"workspace_name":"SP04 Duplicate QA One"}'),
 ('89ae1904-6df7-49bd-85a0-000000000002','{"workspace_name":"SP04 Duplicate QA Two"}');

set local role authenticated;
set local request.jwt.claim.sub='89ae1904-6df7-49bd-85a0-000000000001';
insert into public.leads(organization_id,business_name,phone,email,created_by)
select organization_id, n, p, e, auth.uid() from public.memberships
cross join (values
 ('QA Stop Source','000 123 4567','Stop-Test@example.com'),
 ('QA Other Email Same Phone','+27 (00) 123 4567','independent@example.com'),
 ('QA Same Email Other Phone','0001234568',' stop-test@example.com '),
 ('QA Unrelated','0001234599','other@example.com')
) k(n,p,e) where user_id=auth.uid();
insert into public.products(organization_id,name,unit_price,promo_price,promo_start,promo_end)
select organization_id, label, 100, 75, (now() at time zone 'Africa/Johannesburg')::date, (now() at time zone 'Africa/Johannesburg')::date+10
from public.memberships cross join (values ('QA original offer'),('QA second offer')) v(label) where user_id=auth.uid();

insert into public.pilot_requests(organization_id,lead_id,product_id,channel,reason,source,review_by,confirmed)
select l.organization_id,l.id,p.id,x.channel,'Promotion','In store',(now() at time zone 'Africa/Johannesburg')::date+10,true
from public.leads l join public.products p using(organization_id)
join (values ('QA Stop Source','Call'),('QA Other Email Same Phone','WhatsApp'),('QA Same Email Other Phone','Email'),('QA Unrelated','Call')) x(name,channel) on x.name=l.business_name
where p.name='QA original offer';

insert into public.pilot_events(organization_id,lead_id,kind)
select organization_id,id,'Stop contact' from public.leads where business_name='QA Stop Source';

do $$
begin
  if (select count(*) from public.pilot_queue q join public.leads l on l.id=q.lead_id where q.readiness='Blocked' and l.business_name in ('QA Other Email Same Phone','QA Same Email Other Phone'))<>2 then
    raise exception 'Duplicate phone and email should no longer be ready';
  end if;
  if not exists(select from public.pilot_queue q join public.leads l on l.id=q.lead_id where q.readiness='Ready' and l.business_name='QA Unrelated') then
    raise exception 'Unrelated request incorrectly blocked';
  end if;
  if not exists(select from public.pilot_queue q join public.leads l on l.id=q.lead_id where q.state='Withdrawn' and l.business_name='QA Stop Source') then
    raise exception 'Original customer-request withdrawal changed';
  end if;
end $$;

-- Editing the original record must not change which destination asked to stop.
update public.leads set phone='0000000099',email='replacement@example.com' where business_name='QA Stop Source';

do $$
begin
  begin
    insert into public.pilot_requests(organization_id,lead_id,product_id,channel,reason,source,review_by,confirmed)
    select l.organization_id,l.id,p.id,'Call','Promotion','In store',(now() at time zone 'Africa/Johannesburg')::date+10,true
    from public.leads l join public.products p using(organization_id)
    where l.business_name='QA Other Email Same Phone' and p.name='QA second offer';
    raise exception 'New request did not respect the earlier stop';
  exception when raise_exception then
    if sqlerrm<>'Contact is stopped for this destination' then raise; end if;
  end;
  begin
    update public.pilot_requests set state='Reached'
    where lead_id=(select id from public.leads where business_name='QA Other Email Same Phone') and state='Open';
    raise exception 'Stopped request must not be marked reached';
  exception when raise_exception then
    if sqlerrm<>'Refresh before contact' then raise; end if;
  end;
end $$;

-- Two distinct methods are not conflated (email on same-phone duplicate remains available).
insert into public.pilot_requests(organization_id,lead_id,product_id,channel,reason,source,review_by,confirmed)
select l.organization_id,l.id,p.id,'Email','Promotion','In store',(now() at time zone 'Africa/Johannesburg')::date+10,true
from public.leads l join public.products p using(organization_id)
where l.business_name='QA Other Email Same Phone' and p.name='QA second offer';

set local request.jwt.claim.sub='89ae1904-6df7-49bd-85a0-000000000002';
insert into public.leads(organization_id,business_name,phone,email,created_by)
select organization_id,'QA Separate Workspace','0001234567','Stop-Test@example.com',auth.uid()
from public.memberships where user_id=auth.uid();
insert into public.products(organization_id,name,unit_price,promo_price,promo_start,promo_end)
select organization_id,'QA separate offer',100,75,(now() at time zone 'Africa/Johannesburg')::date,(now() at time zone 'Africa/Johannesburg')::date+10
from public.memberships where user_id=auth.uid();
insert into public.pilot_requests(organization_id,lead_id,product_id,channel,reason,source,review_by,confirmed)
select l.organization_id,l.id,p.id,'Call','Promotion','In store',(now() at time zone 'Africa/Johannesburg')::date+10,true
from public.leads l join public.products p using(organization_id) where l.business_name='QA Separate Workspace';
do $$begin
  if not exists(select from public.pilot_queue where readiness='Ready') then raise exception 'Separate workspace unexpectedly blocked'; end if;
end $$;
select 'passed' as duplicate_stop_checks;
ROLLBACK;
