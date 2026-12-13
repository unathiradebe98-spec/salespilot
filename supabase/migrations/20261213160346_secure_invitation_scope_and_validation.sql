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
  if char_length(normalized_email) > 254
     or normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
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
    where lower(u.email) = normalized_email
  ) then
    raise exception 'This email already belongs to a workspace';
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
