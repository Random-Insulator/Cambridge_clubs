-- ============================================================================
-- CambridgeClubs (CCWS) — Canonical PostgreSQL Schema (Idempotent DDL)
-- Target: Neon Serverless Postgres (Production) & PGlite (Local Development)
-- All statements are safe to re-run across fresh installs and live upgrades.
-- ============================================================================

-- ── 1. Core Existing Tables (extended with multi-tenant school_id & NEP/PARAKH)

CREATE TABLE IF NOT EXISTS activities (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  club_id TEXT NOT NULL,
  data JSONB NOT NULL,
  competency_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  sewa_hours NUMERIC(5,2) NOT NULL DEFAULT 0,
  created_seq BIGSERIAL
);
ALTER TABLE activities ADD COLUMN IF NOT EXISTS school_id VARCHAR(64) NOT NULL DEFAULT 'ccws';
ALTER TABLE activities ADD COLUMN IF NOT EXISTS competency_tags JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE activities ADD COLUMN IF NOT EXISTS sewa_hours NUMERIC(5,2) NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_activities_club ON activities (club_id);
CREATE INDEX IF NOT EXISTS idx_activities_school_club ON activities (school_id, LOWER(club_id), created_seq DESC);

CREATE TABLE IF NOT EXISTS club_settings (
  club_id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  member_password_hash TEXT,
  updated_at TEXT
);
ALTER TABLE club_settings ADD COLUMN IF NOT EXISTS school_id VARCHAR(64) NOT NULL DEFAULT 'ccws';
CREATE INDEX IF NOT EXISTS idx_settings_school ON club_settings (school_id, club_id);

CREATE TABLE IF NOT EXISTS club_members (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  club_id TEXT NOT NULL,
  enrollment_no TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  grade TEXT NOT NULL DEFAULT '',
  section TEXT NOT NULL DEFAULT '',
  password_hash TEXT,
  role TEXT NOT NULL DEFAULT 'member',
  status TEXT NOT NULL DEFAULT 'active',
  house VARCHAR(32) NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  portfolio_public BOOLEAN NOT NULL DEFAULT FALSE,
  added_by TEXT NOT NULL DEFAULT 'seed',
  added_at TEXT,
  last_login_at TEXT,
  UNIQUE (club_id, enrollment_no)
);
ALTER TABLE club_members ADD COLUMN IF NOT EXISTS school_id VARCHAR(64) NOT NULL DEFAULT 'ccws';
ALTER TABLE club_members ADD COLUMN IF NOT EXISTS house VARCHAR(32) NOT NULL DEFAULT '';
ALTER TABLE club_members ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '';
ALTER TABLE club_members ADD COLUMN IF NOT EXISTS portfolio_public BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS idx_members_club ON club_members (club_id);
CREATE INDEX IF NOT EXISTS idx_members_school_club_status ON club_members (school_id, club_id, status);
CREATE INDEX IF NOT EXISTS idx_members_school_house ON club_members (school_id, house);

CREATE TABLE IF NOT EXISTS club_tasks (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  club_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  assigned_to TEXT NOT NULL DEFAULT 'all',
  assigned_to_name TEXT NOT NULL DEFAULT 'All Members',
  due_date TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'normal',
  status TEXT NOT NULL DEFAULT 'todo',
  completed_by JSONB NOT NULL DEFAULT '[]'::jsonb,
  competency_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  sewa_hours NUMERIC(5,2) NOT NULL DEFAULT 0,
  created_by_label TEXT NOT NULL DEFAULT 'Mentor',
  created_at TEXT NOT NULL
);
ALTER TABLE club_tasks ADD COLUMN IF NOT EXISTS school_id VARCHAR(64) NOT NULL DEFAULT 'ccws';
ALTER TABLE club_tasks ADD COLUMN IF NOT EXISTS competency_tags JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE club_tasks ADD COLUMN IF NOT EXISTS sewa_hours NUMERIC(5,2) NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_tasks_club ON club_tasks (club_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tasks_school_club ON club_tasks (school_id, club_id, created_at DESC);

CREATE TABLE IF NOT EXISTS club_messages (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  club_id TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'group',
  thread_enrollment_no TEXT NOT NULL DEFAULT '',
  sender_role TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_badge TEXT NOT NULL DEFAULT 'Member',
  recipient_id TEXT NOT NULL DEFAULT '',
  recipient_name TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  attachment JSONB,
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TEXT NOT NULL
);
ALTER TABLE club_messages ADD COLUMN IF NOT EXISTS school_id VARCHAR(64) NOT NULL DEFAULT 'ccws';
ALTER TABLE club_messages ADD COLUMN IF NOT EXISTS reported BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE club_messages ADD COLUMN IF NOT EXISTS report_count INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_msgs_club_chan ON club_messages (club_id, channel, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_msgs_school_thread ON club_messages (school_id, club_id, channel, thread_enrollment_no, created_at ASC);

CREATE TABLE IF NOT EXISTS message_reports (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  club_id TEXT NOT NULL,
  message_id TEXT NOT NULL REFERENCES club_messages(id) ON DELETE CASCADE,
  reported_by_role VARCHAR(16) NOT NULL DEFAULT 'student',
  reported_by_id TEXT NOT NULL,
  reported_by_name TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  status VARCHAR(24) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed', 'deleted')),
  reviewed_by TEXT NOT NULL DEFAULT '',
  reviewed_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (message_id, reported_by_id)
);
CREATE INDEX IF NOT EXISTS idx_msg_reports_club ON message_reports (school_id, club_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_msg_reports_status ON message_reports (school_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS club_polls (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  club_id TEXT NOT NULL,
  question TEXT NOT NULL,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by TEXT NOT NULL DEFAULT 'Mentor',
  closed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TEXT NOT NULL
);
ALTER TABLE club_polls ADD COLUMN IF NOT EXISTS school_id VARCHAR(64) NOT NULL DEFAULT 'ccws';
CREATE INDEX IF NOT EXISTS idx_polls_club ON club_polls (club_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_polls_school ON club_polls (school_id, club_id, created_at DESC);

-- Legacy binary fallback storage (retained only for offline fallback & old download URLs;
-- new CDN uploads record metadata in club_files below)
CREATE TABLE IF NOT EXISTS club_chat_files (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  club_id TEXT NOT NULL,
  name TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size INTEGER NOT NULL DEFAULT 0,
  data_base64 TEXT NOT NULL,
  created_at TEXT NOT NULL
);
ALTER TABLE club_chat_files ADD COLUMN IF NOT EXISTS school_id VARCHAR(64) NOT NULL DEFAULT 'ccws';

-- Metadata-only registry replacing binary DB storage for Cloudinary / R2 objects
CREATE TABLE IF NOT EXISTS club_files (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  club_id TEXT NOT NULL,
  storage_provider VARCHAR(32) NOT NULL DEFAULT 'cloudinary',
  storage_key TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes INTEGER NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
  entity_type VARCHAR(32) NOT NULL DEFAULT 'chat',
  entity_id TEXT NOT NULL DEFAULT '',
  uploaded_by_role VARCHAR(16) NOT NULL DEFAULT 'mentor',
  uploaded_by_id TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_club_files_school_club ON club_files (school_id, club_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_club_files_entity ON club_files (school_id, entity_type, entity_id);

CREATE TABLE IF NOT EXISTS club_join_requests (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  club_id TEXT NOT NULL,
  enrollment_no TEXT NOT NULL,
  student_name TEXT NOT NULL,
  grade_section TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  interest_note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  claim_code TEXT NOT NULL DEFAULT '',
  initial_password TEXT NOT NULL DEFAULT '',
  claimed_at TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT NOT NULL DEFAULT '',
  reviewed_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
ALTER TABLE club_join_requests ADD COLUMN IF NOT EXISTS school_id VARCHAR(64) NOT NULL DEFAULT 'ccws';
ALTER TABLE club_join_requests ADD COLUMN IF NOT EXISTS claim_code TEXT NOT NULL DEFAULT '';
ALTER TABLE club_join_requests ADD COLUMN IF NOT EXISTS initial_password TEXT NOT NULL DEFAULT '';
ALTER TABLE club_join_requests ADD COLUMN IF NOT EXISTS claimed_at TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_join_club ON club_join_requests (club_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_join_claim ON club_join_requests (school_id, club_id, enrollment_no, claim_code);

CREATE TABLE IF NOT EXISTS club_resources (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  club_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Guide',
  kind TEXT NOT NULL DEFAULT 'link',
  url TEXT NOT NULL DEFAULT '',
  file_id TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT '',
  size INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
ALTER TABLE club_resources ADD COLUMN IF NOT EXISTS school_id VARCHAR(64) NOT NULL DEFAULT 'ccws';
CREATE INDEX IF NOT EXISTS idx_res_club ON club_resources (club_id, created_at DESC);

CREATE TABLE IF NOT EXISTS club_events (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  club_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  event_date TEXT NOT NULL,
  start_time TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  rsvps_json TEXT NOT NULL DEFAULT '[]',
  competency_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  sewa_hours NUMERIC(5,2) NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
ALTER TABLE club_events ADD COLUMN IF NOT EXISTS school_id VARCHAR(64) NOT NULL DEFAULT 'ccws';
ALTER TABLE club_events ADD COLUMN IF NOT EXISTS competency_tags JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE club_events ADD COLUMN IF NOT EXISTS sewa_hours NUMERIC(5,2) NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_events_club ON club_events (club_id, event_date ASC);
CREATE INDEX IF NOT EXISTS idx_events_school ON club_events (school_id, club_id, event_date ASC);

CREATE TABLE IF NOT EXISTS club_badges (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  club_id TEXT NOT NULL,
  enrollment_no TEXT NOT NULL,
  student_name TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'award',
  note TEXT NOT NULL DEFAULT '',
  competency_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  sewa_hours NUMERIC(5,2) NOT NULL DEFAULT 0,
  awarded_by TEXT NOT NULL DEFAULT '',
  awarded_at TEXT NOT NULL
);
ALTER TABLE club_badges ADD COLUMN IF NOT EXISTS school_id VARCHAR(64) NOT NULL DEFAULT 'ccws';
ALTER TABLE club_badges ADD COLUMN IF NOT EXISTS competency_tags JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE club_badges ADD COLUMN IF NOT EXISTS sewa_hours NUMERIC(5,2) NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_badges_club ON club_badges (club_id, enrollment_no, awarded_at DESC);
CREATE INDEX IF NOT EXISTS idx_badges_school ON club_badges (school_id, enrollment_no, awarded_at DESC);

-- ── 2. Attendance (Legacy Table Preserved + Normalized Relational Attendance) ──

CREATE TABLE IF NOT EXISTS club_attendance_sessions (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  club_id TEXT NOT NULL,
  title TEXT NOT NULL,
  session_date TEXT NOT NULL,
  start_time TEXT NOT NULL DEFAULT '',
  check_in_code TEXT NOT NULL DEFAULT '',
  code_expires_at TEXT NOT NULL DEFAULT '',
  records_json TEXT NOT NULL DEFAULT '[]',
  created_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
ALTER TABLE club_attendance_sessions ADD COLUMN IF NOT EXISTS school_id VARCHAR(64) NOT NULL DEFAULT 'ccws';
CREATE INDEX IF NOT EXISTS idx_att_club ON club_attendance_sessions (club_id, session_date DESC);

CREATE TABLE IF NOT EXISTS attendance_sessions (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  club_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  session_date TEXT NOT NULL,
  start_time TEXT NOT NULL DEFAULT '',
  allow_self_checkin BOOLEAN NOT NULL DEFAULT FALSE,
  check_in_code TEXT NOT NULL DEFAULT '',
  code_expires_at TEXT NOT NULL DEFAULT '',
  submitted BOOLEAN NOT NULL DEFAULT FALSE,
  submitted_at TEXT NOT NULL DEFAULT '',
  submitted_by TEXT NOT NULL DEFAULT '',
  locked BOOLEAN NOT NULL DEFAULT FALSE,
  sewa_hours NUMERIC(5,2) NOT NULL DEFAULT 0,
  competency_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
ALTER TABLE attendance_sessions ADD COLUMN IF NOT EXISTS allow_self_checkin BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE attendance_sessions ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
ALTER TABLE attendance_sessions ADD COLUMN IF NOT EXISTS location TEXT NOT NULL DEFAULT '';
ALTER TABLE attendance_sessions ADD COLUMN IF NOT EXISTS submitted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE attendance_sessions ADD COLUMN IF NOT EXISTS submitted_at TEXT NOT NULL DEFAULT '';
ALTER TABLE attendance_sessions ADD COLUMN IF NOT EXISTS submitted_by TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_att_sess_school_club ON attendance_sessions (school_id, club_id, session_date DESC);
CREATE INDEX IF NOT EXISTS idx_att_sess_code ON attendance_sessions (school_id, club_id, check_in_code)
  WHERE check_in_code <> '';

CREATE TABLE IF NOT EXISTS attendance_records (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  session_id TEXT NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
  club_id TEXT NOT NULL,
  enrollment_no TEXT NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'unmarked' CHECK (status IN ('unmarked', 'present', 'absent', 'excused', 'late')),
  source VARCHAR(24) NOT NULL DEFAULT 'mentor_roll_call',
  marked_by TEXT NOT NULL DEFAULT '',
  marked_at TEXT NOT NULL,
  UNIQUE (session_id, enrollment_no)
);
ALTER TABLE attendance_records DROP CONSTRAINT IF EXISTS attendance_records_status_check;
ALTER TABLE attendance_records ADD CONSTRAINT attendance_records_status_check CHECK (status IN ('unmarked', 'present', 'absent', 'excused', 'late'));
CREATE INDEX IF NOT EXISTS idx_att_rec_member ON attendance_records (school_id, club_id, enrollment_no);
CREATE INDEX IF NOT EXISTS idx_att_rec_session ON attendance_records (session_id, status);

CREATE TABLE IF NOT EXISTS attendance_corrections (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  session_id TEXT NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
  club_id TEXT NOT NULL,
  enrollment_no TEXT NOT NULL,
  previous_status VARCHAR(16) NOT NULL DEFAULT 'unmarked',
  new_status VARCHAR(16) NOT NULL CHECK (new_status IN ('present', 'absent', 'excused', 'late')),
  reason TEXT NOT NULL,
  corrected_by_role VARCHAR(16) NOT NULL DEFAULT 'mentor',
  corrected_by TEXT NOT NULL,
  corrected_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_att_corr_session ON attendance_corrections (session_id, corrected_at DESC);
CREATE INDEX IF NOT EXISTS idx_att_corr_member ON attendance_corrections (school_id, club_id, enrollment_no, corrected_at DESC);

-- ── 3. Persistent Rate Limiting, JWT Revocation & Security Audit Logs ────────

-- Existing active tables kept for zero-downtime rollout compatibility
CREATE TABLE IF NOT EXISTS login_attempts (
  attempt_key TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  target_key TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  reset_at BIGINT NOT NULL DEFAULT 0,
  lock_until BIGINT NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
ALTER TABLE login_attempts ADD COLUMN IF NOT EXISTS school_id VARCHAR(64) NOT NULL DEFAULT 'ccws';

CREATE TABLE IF NOT EXISTS api_rate_limits (
  rate_key TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  count INTEGER NOT NULL DEFAULT 0,
  window_start BIGINT NOT NULL DEFAULT 0
);
ALTER TABLE api_rate_limits ADD COLUMN IF NOT EXISTS school_id VARCHAR(64) NOT NULL DEFAULT 'ccws';

-- Canonical security event stream & persistent token blocklist
CREATE TABLE IF NOT EXISTS auth_security_events (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  event_type VARCHAR(48) NOT NULL,
  actor_role VARCHAR(16) NOT NULL DEFAULT '',
  actor_key TEXT NOT NULL DEFAULT '',
  ip_address TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  succeeded BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_auth_sec_school_time ON auth_security_events (school_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_auth_sec_actor_ip ON auth_security_events (actor_key, ip_address, created_at DESC);

CREATE TABLE IF NOT EXISTS revoked_tokens (
  jti TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  subject TEXT NOT NULL DEFAULT '',
  role VARCHAR(16) NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT 'logout',
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_revoked_tokens_expires ON revoked_tokens (expires_at);

-- Append-only security & operational audit log (writes only via repository append)
CREATE TABLE IF NOT EXISTS audit_logs (
  seq BIGSERIAL PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  club_id TEXT NOT NULL DEFAULT '',
  actor_role VARCHAR(16) NOT NULL,
  actor_id TEXT NOT NULL,
  actor_label TEXT NOT NULL DEFAULT '',
  action VARCHAR(64) NOT NULL,
  target_type VARCHAR(32) NOT NULL DEFAULT '',
  target_id TEXT NOT NULL DEFAULT '',
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_school_time ON audit_logs (school_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_club_time ON audit_logs (school_id, club_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_logs (school_id, action, created_at DESC);

-- ── 4. School Facility / Venue & Equipment Bookings ──────────────────────────

CREATE TABLE IF NOT EXISTS facility_bookings (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  club_id TEXT NOT NULL,
  facility_name TEXT NOT NULL,
  resource_name TEXT NOT NULL DEFAULT '',
  facility_type VARCHAR(32) NOT NULL DEFAULT 'room',
  booking_date TEXT NOT NULL,
  start_time VARCHAR(5) NOT NULL CHECK (start_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  end_time VARCHAR(5) NOT NULL CHECK (end_time ~ '^[0-2][0-9]:[0-5][0-9]$' AND end_time > start_time),
  purpose TEXT NOT NULL DEFAULT '',
  expected_headcount INTEGER NOT NULL DEFAULT 0 CHECK (expected_headcount >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'confirmed', 'cancelled')),
  admin_note TEXT NOT NULL DEFAULT '',
  booked_by TEXT NOT NULL DEFAULT '',
  approved_by TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT NOT NULL DEFAULT '',
  reviewed_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
ALTER TABLE facility_bookings ADD COLUMN IF NOT EXISTS resource_name TEXT NOT NULL DEFAULT '';
ALTER TABLE facility_bookings ADD COLUMN IF NOT EXISTS admin_note TEXT NOT NULL DEFAULT '';
ALTER TABLE facility_bookings ADD COLUMN IF NOT EXISTS reviewed_by TEXT NOT NULL DEFAULT '';
ALTER TABLE facility_bookings ADD COLUMN IF NOT EXISTS reviewed_at TEXT NOT NULL DEFAULT '';
ALTER TABLE facility_bookings DROP CONSTRAINT IF EXISTS facility_bookings_status_check;
ALTER TABLE facility_bookings ADD CONSTRAINT facility_bookings_status_check CHECK (status IN ('pending', 'approved', 'rejected', 'confirmed', 'cancelled'));
CREATE INDEX IF NOT EXISTS idx_bookings_overlap ON facility_bookings (school_id, facility_name, booking_date, status, start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_bookings_club ON facility_bookings (school_id, club_id, booking_date DESC);

-- ── 5. NEP 2020 / PARAKH 360° Student Reflections & HPC Drafts ───────────────

CREATE TABLE IF NOT EXISTS student_reflections (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  club_id TEXT NOT NULL,
  enrollment_no TEXT NOT NULL,
  term VARCHAR(32) NOT NULL DEFAULT '2026-27-T1',
  self_rating INTEGER CHECK (self_rating BETWEEN 1 AND 5),
  strengths_note TEXT NOT NULL DEFAULT '',
  growth_goal TEXT NOT NULL DEFAULT '',
  sewa_reflection TEXT NOT NULL DEFAULT '',
  skill_built TEXT NOT NULL DEFAULT '',
  project_contribution TEXT NOT NULL DEFAULT '',
  peer_nomination_enrollment_no TEXT NOT NULL DEFAULT '',
  peer_nomination_category TEXT NOT NULL DEFAULT '',
  peer_nomination_reason TEXT NOT NULL DEFAULT '',
  competency_self_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  mentor_observation TEXT NOT NULL DEFAULT '',
  peer_appreciation TEXT NOT NULL DEFAULT '',
  ai_hpc_remark TEXT NOT NULL DEFAULT '',
  mentor_approved_remark TEXT NOT NULL DEFAULT '',
  approved_for_hpc BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by_student_at TEXT NOT NULL DEFAULT '',
  reviewed_by_mentor TEXT NOT NULL DEFAULT '',
  reviewed_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (school_id, club_id, enrollment_no, term)
);
ALTER TABLE student_reflections ADD COLUMN IF NOT EXISTS skill_built TEXT NOT NULL DEFAULT '';
ALTER TABLE student_reflections ADD COLUMN IF NOT EXISTS project_contribution TEXT NOT NULL DEFAULT '';
ALTER TABLE student_reflections ADD COLUMN IF NOT EXISTS peer_nomination_enrollment_no TEXT NOT NULL DEFAULT '';
ALTER TABLE student_reflections ADD COLUMN IF NOT EXISTS peer_nomination_category TEXT NOT NULL DEFAULT '';
ALTER TABLE student_reflections ADD COLUMN IF NOT EXISTS peer_nomination_reason TEXT NOT NULL DEFAULT '';
ALTER TABLE student_reflections ADD COLUMN IF NOT EXISTS mentor_approved_remark TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_reflections_club_term ON student_reflections (school_id, club_id, term);
CREATE INDEX IF NOT EXISTS idx_reflections_student ON student_reflections (school_id, enrollment_no, term);

-- ── 6. Inter-House Cup Ledger (Idempotent Point Awards) ──────────────────────

CREATE TABLE IF NOT EXISTS house_points_ledger (
  id TEXT PRIMARY KEY,
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  house VARCHAR(32) NOT NULL,
  club_id TEXT NOT NULL DEFAULT '',
  enrollment_no TEXT NOT NULL DEFAULT '',
  student_name TEXT NOT NULL DEFAULT '',
  points INTEGER NOT NULL,
  source_type VARCHAR(32) NOT NULL,
  source_id TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  awarded_by_role VARCHAR(16) NOT NULL DEFAULT 'mentor',
  awarded_by TEXT NOT NULL DEFAULT '',
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (school_id, source_type, source_id, enrollment_no)
);
CREATE INDEX IF NOT EXISTS idx_house_ledger_standings ON house_points_ledger (school_id, house, awarded_at DESC);
CREATE INDEX IF NOT EXISTS idx_house_ledger_club ON house_points_ledger (school_id, club_id, awarded_at DESC);
CREATE INDEX IF NOT EXISTS idx_house_ledger_student ON house_points_ledger (school_id, enrollment_no);

CREATE TABLE IF NOT EXISTS house_config (
  school_id VARCHAR(64) PRIMARY KEY,
  houses JSONB NOT NULL DEFAULT '[]'::jsonb,
  point_rules JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TEXT NOT NULL DEFAULT ''
);

-- ── 5. Dynamic DB-Backed Clubs & Mentor Auth Configuration ───────────────────

CREATE TABLE IF NOT EXISTS clubs (
  school_id VARCHAR(64) NOT NULL DEFAULT 'ccws',
  club_id TEXT NOT NULL,
  name TEXT NOT NULL,
  formatted_name TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'General',
  desc_text TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#1B2A3A',
  bg TEXT NOT NULL DEFAULT 'rgba(27,42,58,0.1)',
  border TEXT NOT NULL DEFAULT 'rgba(27,42,58,0.2)',
  img TEXT NOT NULL DEFAULT 'images/favicon.jpg',
  link TEXT NOT NULL DEFAULT '',
  join_link TEXT NOT NULL DEFAULT '',
  mentor_name TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL DEFAULT '',
  timings TEXT NOT NULL DEFAULT '',
  grades TEXT NOT NULL DEFAULT '',
  day TEXT NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 99,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (school_id, club_id)
);
CREATE INDEX IF NOT EXISTS idx_clubs_school_order ON clubs (school_id, active, sort_order);

-- ── 6. School Configuration (Venues, Active Term, Persistent Admin Auth) ─────

CREATE TABLE IF NOT EXISTS school_config (
  school_id VARCHAR(64) PRIMARY KEY,
  school_name TEXT NOT NULL DEFAULT 'Cambridge Court World School',
  short_name TEXT NOT NULL DEFAULT 'CCWS',
  tagline TEXT NOT NULL DEFAULT 'Co-Curricular Excellence · NEP 2020 & PARAKH Portal',
  logo_url TEXT NOT NULL DEFAULT '/images/favicon.jpg',
  crest_url TEXT NOT NULL DEFAULT '/images/ccws_badge.png',
  primary_color TEXT NOT NULL DEFAULT '#1B2A3A',
  accent_color TEXT NOT NULL DEFAULT '#8B1D2C',
  gold_color TEXT NOT NULL DEFAULT '#D4AF37',
  custom_domain TEXT NOT NULL DEFAULT '',
  active_term TEXT NOT NULL DEFAULT '2026-27-T1',
  venues JSONB NOT NULL DEFAULT '[]'::jsonb,
  admin_password_hash TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE school_config ADD COLUMN IF NOT EXISTS short_name TEXT NOT NULL DEFAULT 'CCWS';
ALTER TABLE school_config ADD COLUMN IF NOT EXISTS tagline TEXT NOT NULL DEFAULT 'Co-Curricular Excellence · NEP 2020 & PARAKH Portal';
ALTER TABLE school_config ADD COLUMN IF NOT EXISTS logo_url TEXT NOT NULL DEFAULT '/images/favicon.jpg';
ALTER TABLE school_config ADD COLUMN IF NOT EXISTS crest_url TEXT NOT NULL DEFAULT '/images/ccws_badge.png';
ALTER TABLE school_config ADD COLUMN IF NOT EXISTS primary_color TEXT NOT NULL DEFAULT '#1B2A3A';
ALTER TABLE school_config ADD COLUMN IF NOT EXISTS accent_color TEXT NOT NULL DEFAULT '#8B1D2C';
ALTER TABLE school_config ADD COLUMN IF NOT EXISTS gold_color TEXT NOT NULL DEFAULT '#D4AF37';
ALTER TABLE school_config ADD COLUMN IF NOT EXISTS custom_domain TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_school_config_domain ON school_config (LOWER(custom_domain));
CREATE INDEX IF NOT EXISTS idx_members_school_enrollment ON club_members (school_id, enrollment_no);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'club_members_club_id_enrollment_no_key') THEN
    ALTER TABLE club_members DROP CONSTRAINT club_members_club_id_enrollment_no_key;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_club_members_school_club_enr') THEN
    ALTER TABLE club_members ADD CONSTRAINT uq_club_members_school_club_enr UNIQUE (school_id, club_id, enrollment_no);
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'club_settings_pkey' AND array_length(conkey, 1) = 1
  ) THEN
    ALTER TABLE club_settings DROP CONSTRAINT club_settings_pkey;
    ALTER TABLE club_settings ADD PRIMARY KEY (school_id, club_id);
  END IF;
END $$;

-- ── 6. DPDP Minor Privacy & Indian Curriculum Framework Columns ───────────────
ALTER TABLE school_config ADD COLUMN IF NOT EXISTS peer_chat_enabled BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE school_config ADD COLUMN IF NOT EXISTS framework_label VARCHAR(16) NOT NULL DEFAULT 'SEWA';
ALTER TABLE club_members ADD COLUMN IF NOT EXISTS guardian_consent BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE club_members ADD COLUMN IF NOT EXISTS portfolio_public BOOLEAN NOT NULL DEFAULT FALSE;
