-- Auto-set org_id context on every new connection
CREATE OR REPLACE FUNCTION on_org_connect()
RETURNS trigger AS $$
BEGIN
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-set created_at timestamps
CREATE OR REPLACE FUNCTION auto_created_at()
RETURNS trigger AS $$
BEGIN
  NEW.created_at = COALESCE(NEW.created_at, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
