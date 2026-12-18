-- Native PostgreSQL only: minimal synthetic representation of observed
-- auth.uid / membership / lead RLS for the SP05C4 contract and race test.
-- This is NOT a full Supabase restore or production migration.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
create schema app_private;
create table auth.users(id uuid primary key,raw_user_meta_data jsonb);
create table public.organizations(id uuid primary key default gen_random_uuid(),name text not null);
create table public.memberships(organization_id uuid not null references public.organizations(id) on delete cascade,user_id uuid not null references auth.users(id) on delete cascade,role text not null,primary key(organization_id,user_id));
create table public.leads(id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,created_by uuid references auth.users(id) on delete set null,business_name text not null,phone text,email text);
create unique index pilot_lead_org on public.leads(organization_id,id);
create function auth.uid() returns uuid language sql stable set search_path='' as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function app_private.is_org_member(target_org uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.memberships m where m.organization_id=target_org and m.user_id=(select auth.uid()));
$$;
create function app_private.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$
 declare workspace uuid;
 begin
  insert into public.organizations(name) values(new.raw_user_meta_data->>'workspace_name') returning id into workspace;
  insert into public.memberships(organization_id,user_id,role) values(workspace,new.id,'owner');
  return new;
 end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function app_private.handle_new_user();
grant usage on schema auth,app_private to authenticated;
grant select on public.memberships to authenticated;
alter table public.memberships enable row level security;
create policy membership_select on public.memberships for select to authenticated using(user_id=(select auth.uid()));
grant select,insert,update,delete on public.leads to authenticated;
alter table public.leads enable row level security;
create policy leads_select_member on public.leads for select to authenticated using(app_private.is_org_member(organization_id));
create policy leads_insert_member on public.leads for insert to authenticated with check(app_private.is_org_member(organization_id) and (created_by is null or created_by=(select auth.uid())));
create policy leads_update_member on public.leads for update to authenticated using(app_private.is_org_member(organization_id)) with check(app_private.is_org_member(organization_id));
