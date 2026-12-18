-- SP-01.1 candidate. Requires isolated schema parity and owner approval before deployment.
-- No external outreach. Do not apply to production as part of a rehearsal.
-- Destination hashes are sensitive, private organizational records; no authenticated table access.
create table app_private.pilot_contact_suppression (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 destination_kind text not null check(destination_kind in ('Phone','Email')),
 destination_key bytea not null check(octet_length(destination_key)=32),
 recorded_at timestamptz not null default clock_timestamp(),
 primary key(organization_id,destination_kind,destination_key)
);
alter table app_private.pilot_contact_suppression enable row level security;
revoke all on app_private.pilot_contact_suppression from public,anon,authenticated;

create function app_private.pilot_destination_key(value text, kind text) returns bytea
language plpgsql immutable strict set search_path='' as $$
declare normalized text;
begin
 if kind='Email' then
  normalized:=lower(btrim(value));
  if normalized='' then return null; end if;
 elsif kind='Phone' then
  normalized:=regexp_replace(value,'[^0-9]','','g');
  if length(normalized)=13 and left(normalized,4)='0027' then normalized:='0'||right(normalized,9);
  elsif length(normalized)=11 and left(normalized,2)='27' then normalized:='0'||right(normalized,9); end if;
  if length(normalized)<7 then return null; end if;
 else return null;
 end if;
 return pg_catalog.sha256(pg_catalog.convert_to(normalized,'UTF8'));
end $$;
revoke all on function app_private.pilot_destination_key(text,text) from public,anon,authenticated;

-- Backfill current known destinations for existing stop/deletion events only. Historical
-- addresses removed before this migration cannot be reconstructed from the available schema.
insert into app_private.pilot_contact_suppression(organization_id,destination_kind,destination_key)
select distinct l.organization_id, k.kind, k.key
from public.leads l join public.pilot_events e on e.organization_id=l.organization_id and e.lead_id=l.id
cross join lateral (values ('Phone',app_private.pilot_destination_key(l.phone,'Phone')),('Email',app_private.pilot_destination_key(l.email,'Email'))) k(kind,key)
where e.kind in ('Stop contact','Deletion review') and k.key is not null
on conflict do nothing;

-- Boolean only, limited to current members and their own existing record.
create function app_private.pilot_contact_suppressed(target_org uuid,target_lead uuid,contact_channel text) returns boolean
language sql stable security definer set search_path='' as $$
 select case when app_private.is_org_member(target_org) is not true then false else exists(
  select 1 from public.leads l join app_private.pilot_contact_suppression s on s.organization_id=l.organization_id
  where l.organization_id=target_org and l.id=target_lead
  and s.destination_kind=case when contact_channel='Email' then 'Email' else 'Phone' end
  and s.destination_key=case when contact_channel='Email' then app_private.pilot_destination_key(l.email,'Email') else app_private.pilot_destination_key(l.phone,'Phone') end
 ) end
$$;
revoke all on function app_private.pilot_contact_suppressed(uuid,uuid,text) from public,anon,authenticated;
grant execute on function app_private.pilot_contact_suppressed(uuid,uuid,text) to authenticated;

-- BEFORE event/contact mutation locks and validates organization; never waits for
-- the advisory lock while holding another row lock. Ordinary contention is a safe
-- retry-required failure, not implicit replay. Real deployments use READ COMMITTED.
create function app_private.pilot_privacy_lock() returns trigger language plpgsql set search_path='' as $$
declare oid uuid;
begin
 oid:=case when tg_op='DELETE' then old.organization_id else new.organization_id end;
 if tg_table_name='pilot_events' then
  if new.kind not in ('Complaint','Privacy concern','Resolved','Stop contact','Deletion review','Sale') then return new; end if;
 end if;
 if current_setting('transaction_isolation') <> 'read committed' then raise exception using errcode='40001',message='Permission changes require a fresh transaction'; end if;
 if current_user='authenticated' and app_private.is_org_member(oid) is not true then raise exception using errcode='42501',message='Workspace access required'; end if;
 if not pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtextextended('salespilot-permission-v1:'||oid::text,0)) then raise exception using errcode='40001',message='Permission status changed concurrently; refresh before retry'; end if;
 if tg_table_name='pilot_events' then new.created_at:=clock_timestamp(); end if;
 if tg_op='DELETE' then return old; end if; return new;
end $$;
revoke all on function app_private.pilot_privacy_lock() from public,anon,authenticated;
create trigger pilot_privacy_event_lock before insert on public.pilot_events for each row execute function app_private.pilot_privacy_lock();
create trigger pilot_privacy_lead_lock before update of phone,email,business_name,contact_person or delete on public.leads for each row execute function app_private.pilot_privacy_lock();

-- Persist both destinations at the moment of an authorized stop/deletion event.
-- This survives edits or removal of the source record, without merging customer identities.
create function app_private.pilot_record_suppression() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.kind not in ('Stop contact','Deletion review') then return new; end if;
 if app_private.is_org_member(new.organization_id) is not true then raise exception using errcode='42501',message='Workspace access required'; end if;
 insert into app_private.pilot_contact_suppression(organization_id,destination_kind,destination_key)
 select l.organization_id,k.kind,k.key from public.leads l
 cross join lateral (values ('Phone',app_private.pilot_destination_key(l.phone,'Phone')),('Email',app_private.pilot_destination_key(l.email,'Email'))) k(kind,key)
 where l.organization_id=new.organization_id and l.id=new.lead_id and k.key is not null
 on conflict do nothing;
 return new;
end $$;
revoke all on function app_private.pilot_record_suppression() from public,anon,authenticated;
create trigger pilot_privacy_suppression after insert on public.pilot_events for each row execute function app_private.pilot_record_suppression();

create or replace view public.pilot_queue with (security_invoker=true) as
with clock as (select (now() at time zone 'Africa/Johannesburg')::date as today),
offers as (select p.*,today,case when today between promo_start and promo_end then promo_price else unit_price end as price from public.products p cross join clock)
select r.*,p.price,
 case when r.state<>'Open' then r.state
 when r.review_by<p.today then 'Expired'
 when exists(select from public.pilot_events e where e.organization_id=r.organization_id and e.lead_id=r.lead_id and kind in ('Stop contact','Deletion review')) or app_private.pilot_contact_suppressed(r.organization_id,r.lead_id,r.channel) then 'Blocked'
 when (select kind from public.pilot_events e where e.organization_id=r.organization_id and e.lead_id=r.lead_id and kind in ('Complaint','Resolved','Privacy concern') order by created_at desc,id desc limit 1) in ('Complaint','Privacy concern') then 'Paused'
 when r.retry_on>p.today then 'Scheduled'
 when not p.active or not p.in_stock then 'Unavailable'
 when (r.reason='Promotion' and p.today between p.promo_start and p.promo_end)
 or (r.reason='Price drop' and p.price<r.original_price)
 or (r.reason='Budget' and p.price<=r.budget)
 or r.reason='Back in stock' then 'Ready' else 'Waiting' end as readiness
from public.pilot_requests r join offers p on p.id=r.product_id and p.organization_id=r.organization_id;
revoke all on public.pilot_queue from public,anon,authenticated;
grant select on public.pilot_queue to authenticated;

create or replace function app_private.pilot_validate() returns trigger language plpgsql set search_path='' as $$
declare l public.leads; p public.products; today date:=(now() at time zone 'Africa/Johannesburg')::date;
begin
 if current_setting('transaction_isolation') <> 'read committed' then raise exception using errcode='40001', message='Permission changes require a fresh transaction'; end if;
 if current_user='authenticated' and app_private.is_org_member(new.organization_id) is not true then raise exception using errcode='42501', message='Workspace access required'; end if;
 if not pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtextextended('salespilot-permission-v1:'||new.organization_id::text,0)) then raise exception using errcode='40001', message='Permission status changed concurrently; refresh before retry'; end if;
 if tg_op='UPDATE' then
  if old.state<>'Open' then raise exception 'Request already closed'; end if;
  if new.state='Reached' or new.retry_on is distinct from old.retry_on then
   if not exists(select from public.pilot_queue where id=old.id and readiness='Ready') then raise exception 'Refresh before contact'; end if;
   if new.retry_on is distinct from old.retry_on and (new.retry_on is null or new.retry_on<=today or new.retry_on>new.review_by) then raise exception 'Check retry date'; end if;
  end if;
  if new.state<>'Open' then new.closed_at:=clock_timestamp(); new.closed_by:=auth.uid(); end if;
  return new;
 end if;
 select * into strict l from public.leads where id=new.lead_id and organization_id=new.organization_id for update;
 select * into strict p from public.products where id=new.product_id and organization_id=new.organization_id and active;
 if new.review_by<today or new.review_by>today+365 or (new.reason='Back in stock' and p.in_stock)
 or (case when new.channel='Email' then coalesce(l.email,'') not like '%_@_%._%' else length(regexp_replace(coalesce(l.phone,''),'[^0-9]','','g'))<7 end)
 or exists(select from public.pilot_events where lead_id=l.id and organization_id=l.organization_id and kind in ('Stop contact','Deletion review'))
 or app_private.pilot_contact_suppressed(new.organization_id,new.lead_id,new.channel)
 then raise exception 'Check date, destination, stock and permission'; end if;
 new.original_price:=case when today between p.promo_start and p.promo_end then p.promo_price else p.unit_price end;
 return new;
end $$;
create or replace function app_private.pilot_close() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_table_name='leads' then
 update public.pilot_requests set state='Reconfirm' where organization_id=new.organization_id and lead_id=new.id and state='Open' and
 ((channel='Email' and new.email is distinct from old.email) or (channel<>'Email' and new.phone is distinct from old.phone) or new.contact_person is distinct from old.contact_person or new.business_name is distinct from old.business_name);
 elsif tg_table_name='products' then
 update public.pilot_requests set state='Reconfirm' where organization_id=new.organization_id and product_id=new.id and state='Open';
 elsif new.kind='Resolved' then
 if (select e.kind from public.pilot_events e where e.organization_id=new.organization_id and e.lead_id=new.lead_id and e.id<>new.id and e.kind in ('Complaint','Privacy concern','Resolved') order by e.created_at desc,e.id desc limit 1) in ('Complaint','Privacy concern') then
   update public.pilot_requests set state='Reconfirm' where organization_id=new.organization_id and lead_id=new.lead_id and state='Open';
 end if;
 elsif new.kind in ('Sale','Stop contact','Deletion review') then
 perform 1 from public.leads where organization_id=new.organization_id and id=new.lead_id for update;
 update public.pilot_requests set state=case when new.kind='Sale' then 'Purchased' else 'Withdrawn' end where organization_id=new.organization_id and lead_id=new.lead_id and state='Open' and (new.product_id is null or product_id=new.product_id);
 end if;
 return new;
end $$;
create or replace function public.set_workspace_member_role(target_organization uuid, target_user uuid, new_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_role text;
  target_role text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if new_role is null or new_role not in ('admin','consultant') then raise exception 'Only admin or consultant roles can be assigned'; end if;

  select m.role into actor_role
  from public.memberships m
  where m.organization_id = target_organization and m.user_id = auth.uid()
  for share;

  if actor_role is distinct from 'owner' then raise exception 'Only the workspace owner can change member roles'; end if;

  select m.role into target_role
  from public.memberships m
  where m.organization_id = target_organization and m.user_id = target_user
  for update;

  if target_role is null then raise exception 'Workspace member not found'; end if;
  if target_role = 'owner' then raise exception 'The workspace owner role cannot be changed here'; end if;

  update public.memberships
  set role = new_role
  where organization_id = target_organization and user_id = target_user;
end;
$$;
revoke all on function public.set_workspace_member_role(uuid,uuid,text) from public;
grant execute on function public.set_workspace_member_role(uuid,uuid,text) to authenticated;

revoke all on function public.set_workspace_member_role(uuid,uuid,text) from anon;

-- Historical requests must not retain consent that preceded a documented
-- resolution of a complaint. Do not attribute a migration to a real user.
update public.pilot_requests r
set state='Reconfirm'
where r.state='Open'
and exists (
 select 1 from public.pilot_events e
 where e.organization_id=r.organization_id and e.lead_id=r.lead_id
 and e.kind='Resolved' and e.created_at >= r.created_at
 and (select prior.kind from public.pilot_events prior
      where prior.organization_id=e.organization_id and prior.lead_id=e.lead_id
      and prior.kind in ('Complaint','Privacy concern','Resolved')
      and (prior.created_at,prior.id)<(e.created_at,e.id)
      order by prior.created_at desc,prior.id desc limit 1) in ('Complaint','Privacy concern')
);
