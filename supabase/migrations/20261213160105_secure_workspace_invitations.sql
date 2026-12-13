create table app_private.workspace_invitations (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  invited_email text not null,
  role text not null check (role in ('admin', 'consultant')),
  invited_by uuid not null references auth.users(id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  accepted_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz,
  constraint workspace_invitations_email_not_blank check (length(trim(invited_email)) > 0)
);

alter table app_private.workspace_invitations enable row level security;
revoke all on table app_private.workspace_invitations from public, anon, authenticated;

create index workspace_invitations_org_email_idx
  on app_private.workspace_invitations (organization_id, invited_email, created_at desc);

create or replace function public.create_workspace_invitation(
  target_organization uuid,
  target_email text,
  new_role text
)
returns table(invite_token uuid, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_role text;
  normalized_email text;
  token_value uuid := pg_catalog.gen_random_uuid();
  expiry_value timestamptz := now() + interval '7 days';
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  normalized_email := lower(trim(coalesce(target_email, '')));
  if char_length(normalized_email) > 254 or normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
    raise exception 'Enter a valid email address';
  end if;

  if new_role not in ('admin', 'consultant') then
    raise exception 'Only admin or consultant roles can be invited';
  end if;

  select m.role into actor_role
  from public.memberships as m
  where m.organization_id = target_organization
    and m.user_id = auth.uid();

  if actor_role is null or actor_role not in ('owner', 'admin') then
    raise exception 'Only workspace owners and admins can invite team members';
  end if;

  if actor_role = 'admin' and new_role <> 'consultant' then
    raise exception 'Admins can invite consultants only';
  end if;

  if exists (
    select 1
    from auth.users as u
    join public.memberships as m on m.user_id = u.id
    where m.organization_id = target_organization
      and lower(u.email) = normalized_email
  ) then
    raise exception 'This email already belongs to the workspace';
  end if;

  update app_private.workspace_invitations as i
  set revoked_at = now()
  where i.organization_id = target_organization
    and i.invited_email = normalized_email
    and i.accepted_at is null
    and i.revoked_at is null;

  insert into app_private.workspace_invitations (
    organization_id,
    invited_email,
    role,
    invited_by,
    token_hash,
    expires_at
  )
  values (
    target_organization,
    normalized_email,
    new_role,
    auth.uid(),
    pg_catalog.encode(
      extensions.digest(pg_catalog.convert_to(token_value::text, 'UTF8'), 'sha256'),
      'hex'
    ),
    expiry_value
  );

  return query select token_value, expiry_value;
end;
$$;

revoke all on function public.create_workspace_invitation(uuid, text, text) from public, anon, authenticated;
grant execute on function public.create_workspace_invitation(uuid, text, text) to authenticated;

create or replace function public.accept_workspace_invitation(invite_token uuid)
returns table(organization_id uuid, organization_name text, assigned_role text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_email text;
  email_confirmed timestamptz;
  invited_org uuid;
  invited_email text;
  invited_role text;
  invite_hash text;
begin
  if auth.uid() is null then
    raise exception 'Please sign in before accepting this invitation';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(auth.uid()::text, 0)
  );

  select u.email, u.email_confirmed_at
  into current_email, email_confirmed
  from auth.users as u
  where u.id = auth.uid();

  if current_email is null then
    raise exception 'Your account could not be verified';
  end if;
  if email_confirmed is null then
    raise exception 'Confirm your email address before accepting this invitation';
  end if;

  invite_hash := pg_catalog.encode(
    extensions.digest(pg_catalog.convert_to(invite_token::text, 'UTF8'), 'sha256'),
    'hex'
  );

  select i.organization_id, i.invited_email, i.role
  into invited_org, invited_email, invited_role
  from app_private.workspace_invitations as i
  where i.token_hash = invite_hash
    and i.accepted_at is null
    and i.revoked_at is null
    and i.expires_at > now()
  for update;

  if invited_org is null then
    raise exception 'This invitation link is invalid, expired, or already used';
  end if;

  if lower(current_email) <> invited_email then
    raise exception 'Sign in using the email address this invitation was sent to';
  end if;

  if exists (
    select 1 from public.memberships as m
    where m.user_id = auth.uid()
  ) then
    raise exception 'This account already belongs to a workspace. Use an account that has not joined another workspace';
  end if;

  insert into public.memberships (organization_id, user_id, role)
  values (invited_org, auth.uid(), invited_role);

  update app_private.workspace_invitations as i
  set accepted_at = now(), accepted_by = auth.uid()
  where i.token_hash = invite_hash;

  return query
  select o.id, o.name, invited_role
  from public.organizations as o
  where o.id = invited_org;
end;
$$;

revoke all on function public.accept_workspace_invitation(uuid) from public, anon, authenticated;
grant execute on function public.accept_workspace_invitation(uuid) to authenticated;
