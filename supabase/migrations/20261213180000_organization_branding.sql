alter table public.organizations
  add column if not exists logo_url text,
  add column if not exists logo_path text;

grant update (name, logo_url, logo_path)
  on table public.organizations to authenticated;

drop policy if exists organizations_update_admin on public.organizations;
create policy organizations_update_admin
  on public.organizations
  for update
  to authenticated
  using (app_private.has_org_role(id, array['owner', 'admin']::text[]))
  with check (app_private.has_org_role(id, array['owner', 'admin']::text[]));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'organization-logos',
  'organization-logos',
  true,
  1048576,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists organization_logo_upload_admin on storage.objects;
create policy organization_logo_upload_admin
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'organization-logos'
    and app_private.has_org_role(
      (storage.foldername(name))[1]::uuid,
      array['owner', 'admin']::text[]
    )
  );

drop policy if exists organization_logo_update_admin on storage.objects;
create policy organization_logo_update_admin
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'organization-logos'
    and app_private.has_org_role(
      (storage.foldername(name))[1]::uuid,
      array['owner', 'admin']::text[]
    )
  )
  with check (
    bucket_id = 'organization-logos'
    and app_private.has_org_role(
      (storage.foldername(name))[1]::uuid,
      array['owner', 'admin']::text[]
    )
  );

drop policy if exists organization_logo_delete_admin on storage.objects;
create policy organization_logo_delete_admin
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'organization-logos'
    and app_private.has_org_role(
      (storage.foldername(name))[1]::uuid,
      array['owner', 'admin']::text[]
    )
  );
