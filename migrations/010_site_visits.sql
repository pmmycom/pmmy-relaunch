-- Anonymous site visit tracking for Live Visitor counts in the admin dashboard
CREATE TABLE IF NOT EXISTS site_visits (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  page        TEXT        NOT NULL,          -- 'home' | 'deals' | 'deal_redirect'
  session_id  TEXT,                          -- client-generated UUID per browser tab session
  visited_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_site_visits_visited_at  ON site_visits(visited_at);
CREATE INDEX IF NOT EXISTS idx_site_visits_session_id  ON site_visits(session_id);
CREATE INDEX IF NOT EXISTS idx_site_visits_page        ON site_visits(page);

-- RLS: anon can insert (tracked from public pages), no one can read via anon key
ALTER TABLE site_visits ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "anon_insert_visits" ON site_visits FOR INSERT WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
