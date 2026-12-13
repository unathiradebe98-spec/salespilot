create or replace function public.list_workspace_invitations(
  target_organization uuid
)
returns table(
  invitation_id uuid,
  invited_email text,
  role text,
  created_at timestamptz,
  expires_at timestamptz,
  is_expired boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_role text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select m.role into actor_role
  from public.memberships as m
  where m.organization_id = target_organization
    and m.user_id = auth.uid();

  if actor_role is null or actor_role not in ('owner', 'admin') then
    raise exception 'Only workspace owners and admins can view invitations';
  end if;

  return query
  select
    i.id,
    i.invited_email,
    i.role,
    i.created_at,
    i.expires_at,
    i.expires_at <= now()
  from app_private.workspace_invitations as i
  where i.organization_id = target_organization
    and i.accepted_at is null
    and i.revoked_at is null
  order by i.created_at desc
  limit 50;
end;
$$;

revoke all on function public.list_workspace_invitations(uuid) from public, anon, authenticated;
grant execute on function public.list_workspace_invitations(uuid) to authenticated;

create or replace function public.revoke_workspace_invitation(
  target_organization uuid,
  target_invitation uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_role text;
  invitation_role text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select m.role into actor_role
  from public.memberships as m
  where m.organization_id = target_organization
    and m.user_id = auth.uid();

  if actor_role is null or actor_role not in ('owner', 'admin') then
    raise exception 'Only workspace owners and admins can revoke invitations';
  end if;

  select i.role into invitation_role
  from app_private.workspace_invitations as i
  where i.id = target_invitation
    and i.organization_id = target_organization
    and i.accepted_at is null
    and i.revoked_at is null
  for update;

  if invitation_role is null then
    raise exception 'This invitation is no longer active';
  end if;

  if actor_role = 'admin' and invitation_role <> 'consultant' then
    raise exception 'Admins can revoke Consultant invitations only';
  end if;

  update app_private.workspace_invitations as i
  set revoked_at = now()
  where i.id = target_invitation
    and i.organization_id = target_organization;

  return true;
end;
$$;

revoke all on function public.revoke_workspace_invitation(uuid, uuid) from public, anon, authenticated;
grant execute on function public.revoke_workspace_invitation(uuid, uuid) to authenticated;
