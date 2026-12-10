-- Versioned Migration 001: DPDP Guardian Consent, Portfolio Privacy & Curriculum Frameworks
CREATE TABLE IF NOT EXISTS schema_migrations (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE school_config ADD COLUMN IF NOT EXISTS peer_chat_enabled BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE school_config ADD COLUMN IF NOT EXISTS framework_label VARCHAR(16) NOT NULL DEFAULT 'SEWA';
ALTER TABLE club_members ADD COLUMN IF NOT EXISTS guardian_consent BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE club_members ADD COLUMN IF NOT EXISTS portfolio_public BOOLEAN NOT NULL DEFAULT FALSE;
