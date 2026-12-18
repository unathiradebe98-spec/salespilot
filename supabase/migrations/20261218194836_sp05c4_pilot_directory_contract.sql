-- SP-05C.4A: additive staging contract. No changes to existing lead grants,
-- policies, suppression triggers or legacy duplicate records.
create function public.pilot_customer_page(
  p_org uuid, p_search text default '', p_after_name text default null,
  p_after_id uuid default null, p_limit integer default 40
)
returns table(id uuid,business_name text,has_phone boolean,phone_tail text,email_domain text)
language plpgsql stable security invoker set search_path = ''
as $$
begin
  if auth.uid() is null or not app_private.is_org_member(p_org) then
    raise exception using errcode='42501',message='Workspace access required';
  end if;
  if p_limit is null or p_limit not between 1 and 100
     or ((p_after_name is null) <> (p_after_id is null))
     or octet_length(coalesce(p_search,'')) > 1024
     or octet_length(coalesce(p_after_name,'')) > 8192 then
    raise exception using errcode='22023',message='Invalid customer page';
  end if;
  -- Literal substring across name + raw phone: % and _ are not wildcards.
  -- Return one lookahead row, not an unbounded list or raw destinations.
  return query
  select l.id,l.business_name,coalesce(l.phone,'') <> '',
    case when coalesce(l.phone,'')<>'' then right(l.phone,4) end,
    case when coalesce(l.phone,'')='' then nullif(split_part(l.email,'@',2),'') end
  from public.leads l
  where l.organization_id=p_org
    and (coalesce(p_search,'')='' or strpos(lower(l.business_name||' '||coalesce(l.phone,'')),lower(p_search))>0)
    and (p_after_name is null or (l.business_name,l.id) > (p_after_name,p_after_id))
  order by l.business_name,l.id
  limit (p_limit+1);
end $$;
revoke all on function public.pilot_customer_page(uuid,text,text,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.pilot_customer_page(uuid,text,text,uuid,integer) to authenticated;

-- Pure helper: existing Pilot digit/27 semantics, plus a complete 0027 prefix.
-- No lookup of customers, suppression fingerprints, or cross-org data.
create function app_private.pilot_duplicate_phone_key(p_phone text)
returns text language sql immutable strict security invoker set search_path = ''
as $$
  select case when digits ~ '^0027[0-9]{9}$' then '0'||substr(digits,5)
    else regexp_replace(digits,'^27','0') end
  from (select regexp_replace(p_phone,'[^0-9]','','g') as digits) v;
$$;
revoke all on function app_private.pilot_duplicate_phone_key(text) from public,anon,authenticated,service_role;
grant execute on function app_private.pilot_duplicate_phone_key(text) to authenticated;

create function public.pilot_create_customer(p_org uuid,p_name text,p_phone text,p_email text)
returns uuid
language plpgsql volatile security invoker set search_path = ''
as $$
declare
  name_value text:=nullif(btrim(p_name),'');
  phone_value text:=nullif(btrim(p_phone),'');
  email_value text:=nullif(btrim(p_email),'');
  phone_key text;
  created uuid;
begin
  if auth.uid() is null or not app_private.is_org_member(p_org) then
    raise exception using errcode='42501',message='Workspace access required';
  end if;
  if name_value is null or (phone_value is null and email_value is null)
     or octet_length(name_value)>512 or octet_length(coalesce(phone_value,''))>128
     or octet_length(coalesce(email_value,''))>320 then
    raise exception using errcode='22023',message='Add a name and one contact method within the supported limits';
  end if;
  phone_key:=app_private.pilot_duplicate_phone_key(phone_value);
  -- Serialize this Pilot create operation per workspace. The lock is
  -- transaction-scoped and acquired only for an authorized workspace.
  -- Other legacy writers intentionally retain their existing behaviour.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_org::text, 50304));
  if auth.uid() is null or not app_private.is_org_member(p_org) then
    raise exception using errcode='42501',message='Workspace access required';
  end if;
  if exists(
    select 1 from public.leads l where l.organization_id=p_org
      and ((phone_value is not null and app_private.pilot_duplicate_phone_key(l.phone)=phone_key)
           or (email_value is not null and lower(btrim(l.email))=lower(email_value)))
  ) then
    raise exception using errcode='23505',message='This contact already exists. Search Customers first.';
  end if;
  insert into public.leads(organization_id,business_name,phone,email,created_by)
    values(p_org,name_value,phone_value,email_value,auth.uid()) returning id into created;
  return created;
end $$;
revoke all on function public.pilot_create_customer(uuid,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.pilot_create_customer(uuid,text,text,text) to authenticated;
