-- Isolated prototype only. No hosted role or database settings are changed.
BEGIN;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_db_role_setting s
    JOIN pg_catalog.pg_roles r ON r.oid = s.setrole
    CROSS JOIN LATERAL unnest(s.setconfig) c
    WHERE r.rolname = 'authenticator' AND c LIKE 'pgrst.db_pre_request=%'
  ) THEN
    RAISE EXCEPTION 'Existing Data API pre-request guard requires explicit compatibility review';
  END IF;
END
$$;
CREATE SCHEMA sp015_session_guard;
REVOKE ALL ON SCHEMA sp015_session_guard FROM PUBLIC;
GRANT USAGE ON SCHEMA sp015_session_guard TO anon, authenticated, service_role;
CREATE FUNCTION sp015_session_guard.session_is_current()
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  session_id uuid;
  caller_id uuid;
BEGIN
  caller_id := auth.uid();
  session_id := (auth.jwt()->>'session_id')::uuid;
  IF caller_id IS NULL OR session_id IS NULL THEN RETURN false; END IF;
  RETURN EXISTS (
    SELECT 1 FROM auth.sessions s
    WHERE s.id = session_id AND s.user_id = caller_id
      AND (s.not_after IS NULL OR s.not_after > pg_catalog.now())
  );
EXCEPTION WHEN invalid_text_representation THEN
  RETURN false;
END
$$;
REVOKE ALL ON FUNCTION sp015_session_guard.session_is_current() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sp015_session_guard.session_is_current() TO authenticated;
CREATE FUNCTION sp015_session_guard.require_current_session()
RETURNS void
LANGUAGE plpgsql SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF current_user = 'authenticated' AND NOT sp015_session_guard.session_is_current() THEN
    RAISE EXCEPTION USING ERRCODE = 'PT401', MESSAGE = 'Session no longer active. Sign in again.';
  END IF;
END
$$;
REVOKE ALL ON FUNCTION sp015_session_guard.require_current_session() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sp015_session_guard.require_current_session() TO anon, authenticated, service_role;
ALTER ROLE authenticator SET pgrst.db_pre_request = 'sp015_session_guard.require_current_session';
NOTIFY pgrst, 'reload config';
NOTIFY pgrst, 'reload schema';
COMMIT;
