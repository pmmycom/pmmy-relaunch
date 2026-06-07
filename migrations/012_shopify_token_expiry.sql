-- Shopify offline tokens now expire (as of 2024-07+).
-- Store refresh token + expiry so the sync route can auto-refresh before each API call.
ALTER TABLE vendors
  ADD COLUMN IF NOT EXISTS shopify_refresh_token     TEXT,
  ADD COLUMN IF NOT EXISTS shopify_token_expires_at  TIMESTAMPTZ;
