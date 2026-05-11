-- User-defined function for automation processing (called by QStash)
CREATE OR REPLACE FUNCTION get_user_automations(p_user_id text, p_org_id text)
RETURNS TABLE(
  id uuid,
  automation_type text,
  cron_expression text,
  timezone text,
  config jsonb,
  is_active boolean,
  last_run_at timestamptz
) LANGUAGE plpgsql AS $$
BEGIN
  RETURN QUERY
  SELECT
    ua.id,
    ua.automation_type,
    ua.cron_expression,
    ua.timezone,
    ua.config,
    ua.is_active,
    ua.last_run_at
  FROM user_automations ua
  WHERE ua.user_id = p_user_id
    AND ua.org_id = p_org_id
    AND ua.is_active = true;
END;
$$;
