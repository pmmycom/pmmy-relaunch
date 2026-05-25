-- Atomic redemption counter increment called from /r/[code] redirect route
CREATE OR REPLACE FUNCTION increment_deal_redemptions(deal_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
AS $$
  UPDATE deals SET redemptions = redemptions + 1 WHERE id = deal_id;
$$;

GRANT EXECUTE ON FUNCTION increment_deal_redemptions(uuid) TO anon, authenticated, service_role;
