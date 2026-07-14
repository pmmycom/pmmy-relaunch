-- ── Email Automation ────────────────────────────────────────────────

-- Top-level sequences (e.g. "Welcome Series", "Re-engagement")
CREATE TABLE IF NOT EXISTS email_sequences (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT        NOT NULL,
  description TEXT,
  is_active   BOOLEAN     NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Individual steps / email templates within a sequence
CREATE TABLE IF NOT EXISTS email_steps (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  sequence_id  UUID        NOT NULL REFERENCES email_sequences(id) ON DELETE CASCADE,
  step_order   INTEGER     NOT NULL DEFAULT 0,
  name         TEXT        NOT NULL,
  subject      TEXT        NOT NULL DEFAULT '',
  body_html    TEXT        NOT NULL DEFAULT '',
  -- Schedule: one of the two should be set (relative OR absolute)
  delay_days   INTEGER,       -- relative: N days after trigger event
  scheduled_at TIMESTAMPTZ,   -- absolute: specific date/time to send
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- Send log: one row per recipient per step
CREATE TABLE IF NOT EXISTS email_logs (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  step_id         UUID        NOT NULL REFERENCES email_steps(id) ON DELETE CASCADE,
  recipient_email TEXT        NOT NULL,
  recipient_name  TEXT,
  status          TEXT        NOT NULL DEFAULT 'pending', -- pending | sent | failed
  scheduled_at    TIMESTAMPTZ,
  sent_at         TIMESTAMPTZ,
  error_message   TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- All access through service role in API routes
ALTER TABLE email_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_steps     ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_logs      ENABLE ROW LEVEL SECURITY;
