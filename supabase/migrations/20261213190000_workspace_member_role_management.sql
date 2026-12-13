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
  if new_role not in ('admin','consultant') then raise exception 'Only admin or consultant roles can be assigned'; end if;

  select m.role into actor_role
  from public.memberships m
  where m.organization_id = target_organization and m.user_id = auth.uid();

  if actor_role <> 'owner' then raise exception 'Only the workspace owner can change member roles'; end if;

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
