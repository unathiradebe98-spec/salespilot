-- SalesPilot by Narwhal. One product row represents one exact SKU.
alter table public.products
 add column promo_price numeric(12,2),
 add column promo_start date,
 add column promo_end date,
 add column in_stock boolean not null default true,
 add constraint valid_promo check (
 (promo_price is null and promo_start is null and promo_end is null) or
 (promo_price is not null and promo_start is not null and promo_end is not null
 and promo_price>=0 and promo_price<unit_price and promo_start<=promo_end)),
 add constraint pilot_product_org unique(organization_id,id);
alter table public.leads add constraint pilot_lead_org unique(organization_id,id);

create table public.pilot_events (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null, lead_id uuid not null,
 product_id uuid, actor uuid default auth.uid() not null,
 kind text not null check(kind in ('Visit','Sale','Complaint','Resolved','Stop contact','Access','Correction','Deletion review','Privacy concern')),
 note text not null default '' check(length(note)<=500),
 amount numeric(12,2), created_at timestamptz not null default clock_timestamp(),
 check ((kind='Sale' and product_id is not null and amount is not null and amount>=0 and amount<'Infinity'::numeric)
 or (kind<>'Sale' and product_id is null and amount is null)),
 foreign key(organization_id,lead_id) references public.leads(organization_id,id) on delete cascade,
 foreign key(organization_id,product_id) references public.products(organization_id,id)
);
create index pilot_event_lead on public.pilot_events(organization_id,lead_id,created_at desc);
create index pilot_event_product on public.pilot_events(organization_id,product_id);
create table public.pilot_requests (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null,
 lead_id uuid not null, product_id uuid not null,
 created_by uuid not null default auth.uid(), created_at timestamptz not null default clock_timestamp(),
 channel text not null check(channel in ('Call','WhatsApp','Email')),
 source text not null check(source in ('In store','Phone','Customer message')),
 reason text not null check(reason in ('Promotion','Price drop','Budget','Back in stock')),
 budget numeric(12,2), review_by date not null,
 confirmed boolean not null check(confirmed), original_price numeric not null,
 state text not null default 'Open' check(state in ('Open','Reached','Withdrawn','Purchased','Reconfirm')),
 retry_on date, closed_at timestamptz, closed_by uuid,
 check((reason='Budget' and budget is not null and budget>0 and budget<'Infinity'::numeric) or (reason<>'Budget' and budget is null)),
 foreign key(organization_id,lead_id) references public.leads(organization_id,id) on delete cascade,
 foreign key(organization_id,product_id) references public.products(organization_id,id)
);
create unique index pilot_open on public.pilot_requests(organization_id,lead_id,product_id) where state='Open';
create index pilot_req_lead on public.pilot_requests(organization_id,lead_id);
create index pilot_req_product on public.pilot_requests(organization_id,product_id);
alter table public.pilot_requests enable row level security;
alter table public.pilot_events enable row level security;
revoke all on public.pilot_requests,public.pilot_events from public,anon,authenticated;
grant select,insert(organization_id,lead_id,product_id,channel,reason,source,budget,review_by,confirmed),update(state,retry_on) on public.pilot_requests to authenticated;
grant select,insert(organization_id,lead_id,product_id,kind,note,amount) on public.pilot_events to authenticated;
create policy pilot_read on public.pilot_requests for select to authenticated using(app_private.is_org_member(organization_id));
create policy pilot_create on public.pilot_requests for insert to authenticated with check(app_private.is_org_member(organization_id) and created_by=(select auth.uid()));
create policy pilot_edit on public.pilot_requests for update to authenticated using(app_private.is_org_member(organization_id)) with check(app_private.is_org_member(organization_id));
create policy pilot_read on public.pilot_events for select to authenticated using(app_private.is_org_member(organization_id));
create policy pilot_log on public.pilot_events for insert to authenticated with check(app_private.is_org_member(organization_id) and actor=(select auth.uid()) and (kind<>'Resolved' or app_private.has_org_role(organization_id,array['owner','admin'])));

create view public.pilot_queue with (security_invoker=true) as
with clock as (select (now() at time zone 'Africa/Johannesburg')::date as today),
offers as (select p.*,today,case when today between promo_start and promo_end then promo_price else unit_price end as price from public.products p cross join clock)
select r.*,p.price,
 case when r.state<>'Open' then r.state
 when r.review_by<p.today then 'Expired'
 when exists(select from public.pilot_events e where e.organization_id=r.organization_id and e.lead_id=r.lead_id and kind in ('Stop contact','Deletion review')) then 'Blocked'
 when (select kind from public.pilot_events e where e.organization_id=r.organization_id and e.lead_id=r.lead_id and kind in ('Complaint','Resolved','Privacy concern') order by created_at desc limit 1) in ('Complaint','Privacy concern') then 'Paused'
 when r.retry_on>p.today then 'Scheduled'
 when not p.active or not p.in_stock then 'Unavailable'
 when (r.reason='Promotion' and p.today between p.promo_start and p.promo_end)
 or (r.reason='Price drop' and p.price<r.original_price)
 or (r.reason='Budget' and p.price<=r.budget)
 or r.reason='Back in stock' then 'Ready' else 'Waiting' end as readiness
from public.pilot_requests r join offers p on p.id=r.product_id and p.organization_id=r.organization_id;
revoke all on public.pilot_queue from public,anon,authenticated;
grant select on public.pilot_queue to authenticated;

create function app_private.pilot_validate() returns trigger language plpgsql set search_path='' as $$
declare l public.leads; p public.products; today date:=(now() at time zone 'Africa/Johannesburg')::date;
begin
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
 then raise exception 'Check date, destination, stock and permission'; end if;
 new.original_price:=case when today between p.promo_start and p.promo_end then p.promo_price else p.unit_price end;
 return new;
end $$;
create trigger pilot_validate before insert or update on public.pilot_requests for each row execute function app_private.pilot_validate();

create function app_private.pilot_close() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_table_name='leads' then
 update public.pilot_requests set state='Reconfirm' where organization_id=new.organization_id and lead_id=new.id and state='Open' and
 ((channel='Email' and new.email is distinct from old.email) or (channel<>'Email' and new.phone is distinct from old.phone) or new.contact_person is distinct from old.contact_person or new.business_name is distinct from old.business_name);
 elsif tg_table_name='products' then
 update public.pilot_requests set state='Reconfirm' where organization_id=new.organization_id and product_id=new.id and state='Open';
 elsif new.kind in ('Sale','Stop contact','Deletion review') then
 perform 1 from public.leads where organization_id=new.organization_id and id=new.lead_id for update;
 update public.pilot_requests set state=case when new.kind='Sale' then 'Purchased' else 'Withdrawn' end where organization_id=new.organization_id and lead_id=new.lead_id and state='Open' and (new.product_id is null or product_id=new.product_id);
 end if;
 return new;
end $$;
create trigger pilot_change after update of phone,email,contact_person,business_name on public.leads for each row execute function app_private.pilot_close();
create trigger pilot_variant after update of sku,name on public.products for each row when (old.sku is distinct from new.sku or old.name is distinct from new.name) execute function app_private.pilot_close();
create trigger pilot_event after insert on public.pilot_events for each row execute function app_private.pilot_close();
revoke execute on function app_private.pilot_close(),app_private.pilot_validate() from public,anon,authenticated;

create table public.pilot_goals(
 organization_id uuid not null references public.organizations(id) on delete cascade,
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 target integer not null check(target between 1 and 999),
 primary key(organization_id,user_id)
);
alter table public.pilot_goals enable row level security;
revoke all on public.pilot_goals from public,anon,authenticated;
grant select,insert,update on public.pilot_goals to authenticated;
create policy own_goal on public.pilot_goals for all to authenticated
 using(user_id=(select auth.uid()) and app_private.is_org_member(organization_id))
 with check(user_id=(select auth.uid()) and app_private.is_org_member(organization_id));
