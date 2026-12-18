-- Rollback only the exact isolated prototype, never a pre-existing hook.
BEGIN;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_db_role_setting s
    JOIN pg_catalog.pg_roles r ON r.oid=s.setrole
    WHERE r.rolname='authenticator' AND s.setdatabase=0
      AND 'pgrst.db_pre_request=sp015_session_guard.require_current_session'=ANY(s.setconfig)
  ) THEN
    RAISE EXCEPTION 'Refusing to reset an unknown pre-request configuration';
  END IF;
END
$$;
ALTER ROLE authenticator RESET pgrst.db_pre_request;
DROP FUNCTION sp015_session_guard.require_current_session();
DROP FUNCTION sp015_session_guard.session_is_current();
DROP SCHEMA sp015_session_guard;
NOTIFY pgrst, 'reload config';
NOTIFY pgrst, 'reload schema';
COMMIT;
