-- Synthetic minimum pre-retail schema contract only; not a production schema dump.
-- Load into a newly created disposable database, never an existing application database.
CREATE SCHEMA auth;
CREATE SCHEMA app_private;
CREATE TABLE auth.users(id uuid PRIMARY KEY, raw_user_meta_data jsonb DEFAULT '{}', email text, email_confirmed_at timestamptz);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
CREATE TABLE public.organizations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL);
CREATE TABLE public.memberships(organization_id uuid REFERENCES public.organizations ON DELETE CASCADE, user_id uuid REFERENCES auth.users ON DELETE CASCADE, role text NOT NULL CHECK(role IN ('owner','admin','consultant')), created_at timestamptz DEFAULT now(), PRIMARY KEY(organization_id,user_id));
CREATE FUNCTION app_private.is_org_member(target uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM public.memberships WHERE organization_id=target AND user_id=auth.uid()) $$;
CREATE FUNCTION app_private.has_org_role(target uuid, roles text[]) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM public.memberships WHERE organization_id=target AND user_id=auth.uid() AND role=ANY(roles)) $$;
CREATE FUNCTION app_private.fixture_signup() RETURNS trigger LANGUAGE plpgsql AS $$ DECLARE oid uuid; BEGIN IF new.raw_user_meta_data->>'workspace_name' IS NOT NULL THEN INSERT INTO public.organizations(name) VALUES(new.raw_user_meta_data->>'workspace_name') RETURNING id INTO oid; INSERT INTO public.memberships VALUES(oid,new.id,'owner',now()); END IF; RETURN new; END $$;
CREATE TRIGGER fixture_signup AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION app_private.fixture_signup();
CREATE TABLE public.leads(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES public.organizations ON DELETE CASCADE, business_name text NOT NULL, phone text, email text, contact_person text, created_by uuid REFERENCES auth.users);
CREATE TABLE public.products(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES public.organizations ON DELETE CASCADE, name text NOT NULL, sku text, unit_price numeric(12,2) NOT NULL, active boolean NOT NULL DEFAULT true);
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
CREATE POLICY lead_member ON public.leads FOR ALL TO authenticated USING(app_private.is_org_member(organization_id)) WITH CHECK(app_private.is_org_member(organization_id));
CREATE POLICY product_read ON public.products FOR SELECT TO authenticated USING(app_private.is_org_member(organization_id));
CREATE POLICY product_manage ON public.products FOR ALL TO authenticated USING(app_private.has_org_role(organization_id,ARRAY['owner','admin'])) WITH CHECK(app_private.has_org_role(organization_id,ARRAY['owner','admin']));
CREATE POLICY member_read ON public.memberships FOR SELECT TO authenticated USING(app_private.is_org_member(organization_id));
CREATE POLICY organization_read ON public.organizations FOR SELECT TO authenticated USING(app_private.is_org_member(id));
GRANT USAGE ON SCHEMA auth,app_private TO authenticated,anon;
GRANT EXECUTE ON FUNCTION auth.uid(),app_private.is_org_member(uuid),app_private.has_org_role(uuid,text[]) TO authenticated,anon;
GRANT SELECT ON public.organizations,public.memberships TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.leads,public.products TO authenticated;
