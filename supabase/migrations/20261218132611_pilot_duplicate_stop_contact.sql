-- Preserve a stop decision for an exact destination, within its own workspace.
-- Do not backfill old events from today's contact details: those can have changed.
create table app_private.pilot_stopped_destinations (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  method text not null check (method in ('phone','email')),
  fingerprint bytea not null check (octet_length(fingerprint)=32),
  recorded_at timestamptz not null default clock_timestamp(),
  primary key (organization_id,method,fingerprint)
);
alter table app_private.pilot_stopped_destinations enable row level security;
revoke all on app_private.pilot_stopped_destinations from public,anon,authenticated,service_role;

create function app_private.pilot_destination_fingerprint(workspace uuid, method text, destination text)
returns bytea
language plpgsql immutable strict set search_path = ''
as $$
declare canonical text := btrim(destination);
begin
  if method='email' then
    canonical := lower(canonical);
    if octet_length(canonical)>254 or canonical !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then return null; end if;
  elsif method='phone' then
    if canonical !~ '^[+0-9][0-9 ().-]*$' then return null; end if;
    canonical := regexp_replace(canonical,'[ ().-]','','g');
    if canonical ~ '^0[0-9]{9}$' then
      canonical := '+27'||substr(canonical,2);
    elsif canonical ~ '^0027[0-9]{9}$' then
      canonical := '+'||substr(canonical,3);
    elsif canonical !~ '^\+[1-9][0-9]{7,14}$' then
      return null;
    end if;
    if canonical ~ '^\+27' and canonical !~ '^\+27[0-9]{9}$' then return null; end if;
  else
    return null;
  end if;
  return extensions.digest(workspace::text||':'||method||':'||canonical,'sha256');
end $$;
revoke all on function app_private.pilot_destination_fingerprint(uuid,text,text) from public,anon,authenticated,service_role;

create function app_private.pilot_capture_stop_destination()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into app_private.pilot_stopped_destinations(organization_id,method,fingerprint)
  select new.organization_id, m.method, key.fingerprint
  from public.leads as l
  cross join lateral (values ('phone',l.phone),('email',l.email)) as m(method,destination)
  cross join lateral (select app_private.pilot_destination_fingerprint(l.organization_id,m.method,m.destination) as fingerprint) as key
  where l.organization_id=new.organization_id and l.id=new.lead_id and key.fingerprint is not null
  on conflict do nothing;
  return new;
end $$;
revoke all on function app_private.pilot_capture_stop_destination() from public,anon,authenticated,service_role;
-- Runs after the existing pilot_event trigger, while its customer-row lock is held.
create trigger pilot_z_capture_stop after insert on public.pilot_events
for each row when (new.kind='Stop contact') execute function app_private.pilot_capture_stop_destination();

create function app_private.pilot_destination_is_stopped(workspace uuid, customer uuid, channel text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select case when app_private.is_org_member(workspace) then exists(
    select 1 from public.leads l
    join app_private.pilot_stopped_destinations s
      on s.organization_id=l.organization_id
      and s.method=case when channel='Email' then 'email' else 'phone' end
      and s.fingerprint=app_private.pilot_destination_fingerprint(
        l.organization_id,s.method,case when channel='Email' then l.email else l.phone end)
    where l.organization_id=workspace and l.id=customer
      and channel in ('Email','Call','WhatsApp')
  ) else false end;
$$;
revoke all on function app_private.pilot_destination_is_stopped(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function app_private.pilot_destination_is_stopped(uuid,uuid,text) to authenticated;

create function app_private.pilot_guard_stopped_request()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if app_private.pilot_destination_is_stopped(new.organization_id,new.lead_id,new.channel) then
    raise exception 'Contact is stopped for this destination';
  end if;
  return new;
end $$;
revoke all on function app_private.pilot_guard_stopped_request() from public,anon,authenticated,service_role;
-- Existing validation runs first, preserving same-record errors and checks.
create trigger pilot_z_guard_stopped_request before insert on public.pilot_requests
for each row execute function app_private.pilot_guard_stopped_request();

-- Keep the original view's columns, security mode, grants, and state semantics.
create or replace view public.pilot_queue with (security_invoker=true) as
with clock as (select (now() at time zone 'Africa/Johannesburg')::date as today),
offers as (select p.*,today,case when today between promo_start and promo_end then promo_price else unit_price end as price from public.products p cross join clock)
select r.*,p.price,
 case when r.state<>'Open' then r.state
 when r.review_by<p.today then 'Expired'
 when exists(select from public.pilot_events e where e.organization_id=r.organization_id and e.lead_id=r.lead_id and kind in ('Stop contact','Deletion review')) then 'Blocked'
 when app_private.pilot_destination_is_stopped(r.organization_id,r.lead_id,r.channel) then 'Blocked'
 when (select kind from public.pilot_events e where e.organization_id=r.organization_id and e.lead_id=r.lead_id and kind in ('Complaint','Resolved','Privacy concern') order by created_at desc limit 1) in ('Complaint','Privacy concern') then 'Paused'
 when r.retry_on>p.today then 'Scheduled'
 when not p.active or not p.in_stock then 'Unavailable'
 when (r.reason='Promotion' and p.today between p.promo_start and p.promo_end)
 or (r.reason='Price drop' and p.price<r.original_price)
 or (r.reason='Budget' and p.price<=r.budget)
 or r.reason='Back in stock' then 'Ready' else 'Waiting' end as readiness
from public.pilot_requests r join offers p on p.id=r.product_id and p.organization_id=r.organization_id;
