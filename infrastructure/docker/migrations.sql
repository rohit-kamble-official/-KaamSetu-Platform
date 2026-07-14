-- ============================================================
-- KaamSetu — Production Database Migrations
-- PostgreSQL 15+ with PostGIS extension
-- Run: psql $DATABASE_URL -f migrations.sql
-- ============================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── USERS ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  phone           VARCHAR(10) UNIQUE NOT NULL,
  name            VARCHAR(100) NOT NULL DEFAULT '',
  role            VARCHAR(20) NOT NULL CHECK (role IN ('worker','employer','admin','super_admin')),
  language        VARCHAR(5) NOT NULL DEFAULT 'hi'
                    CHECK (language IN ('hi','mr','en','ta','te','bn','kn','gu','pa')),
  kyc_status      VARCHAR(30) NOT NULL DEFAULT 'none'
                    CHECK (kyc_status IN ('none','aadhaar_pending','face_pending','bank_pending','complete')),
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_phone ON users (phone);
CREATE INDEX idx_users_role ON users (role);
CREATE INDEX idx_users_is_active ON users (is_active);

-- ─── USER DEVICES (FCM tokens) ────────────────────────────────
CREATE TABLE IF NOT EXISTS user_devices (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id   VARCHAR(200) NOT NULL,
  fcm_token   TEXT,
  platform    VARCHAR(10) DEFAULT 'android',
  last_seen   TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, device_id)
);

CREATE INDEX idx_user_devices_user_id ON user_devices (user_id);

-- ─── WORKER PROFILES ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS worker_profiles (
  user_id              UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  kaam_score           SMALLINT NOT NULL DEFAULT 500 CHECK (kaam_score BETWEEN 0 AND 1000),
  trade_category       VARCHAR(30) DEFAULT 'other',
  skills               JSONB NOT NULL DEFAULT '[]',
  experience_years     SMALLINT DEFAULT 0,
  daily_rate_min       INTEGER DEFAULT 0,   -- paise
  daily_rate_max       INTEGER DEFAULT 0,   -- paise
  last_location        GEOMETRY(Point, 4326),
  location_city        VARCHAR(100),
  availability_status  VARCHAR(20) DEFAULT 'offline'
                         CHECK (availability_status IN ('available','busy','offline')),
  wallet_balance       BIGINT NOT NULL DEFAULT 0 CHECK (wallet_balance >= 0),  -- paise
  aadhaar_verified     BOOLEAN NOT NULL DEFAULT FALSE,
  aadhaar_hash         TEXT,  -- encrypted
  aadhaar_name         VARCHAR(100),
  face_verified        BOOLEAN NOT NULL DEFAULT FALSE,
  bank_verified        BOOLEAN NOT NULL DEFAULT FALSE,
  bank_account         VARCHAR(20),  -- masked
  bank_ifsc            VARCHAR(11),
  insurance_active     BOOLEAN NOT NULL DEFAULT FALSE,
  average_rating       NUMERIC(3,2) DEFAULT 0,
  total_jobs_done      INTEGER DEFAULT 0,
  total_earnings       BIGINT DEFAULT 0,  -- paise
  profile_photo_url    TEXT,
  bio                  TEXT,
  last_seen            TIMESTAMPTZ DEFAULT NOW(),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_wp_kaam_score ON worker_profiles (kaam_score DESC);
CREATE INDEX idx_wp_availability ON worker_profiles (availability_status);
CREATE INDEX idx_wp_trade ON worker_profiles (trade_category);
CREATE INDEX idx_wp_location ON worker_profiles USING GIST (last_location);
CREATE INDEX idx_wp_city ON worker_profiles (location_city);

-- ─── EMPLOYER PROFILES ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS employer_profiles (
  user_id            UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  company_name       VARCHAR(200) NOT NULL DEFAULT '',
  business_type      VARCHAR(100),
  gst_number         VARCHAR(20),
  location           GEOMETRY(Point, 4326),
  location_city      VARCHAR(100),
  escrow_balance     BIGINT NOT NULL DEFAULT 0,  -- paise
  is_verified        BOOLEAN NOT NULL DEFAULT FALSE,
  average_rating     NUMERIC(3,2) DEFAULT 0,
  total_jobs_posted  INTEGER DEFAULT 0,
  logo_url           TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ep_city ON employer_profiles (location_city);
CREATE INDEX idx_ep_verified ON employer_profiles (is_verified);

-- ─── JOBS ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS jobs (
  id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employer_id          UUID NOT NULL REFERENCES users(id),
  title                VARCHAR(200) NOT NULL,
  description          TEXT NOT NULL,
  trade_category       VARCHAR(30) NOT NULL,
  skills               JSONB NOT NULL DEFAULT '[]',
  daily_wage           INTEGER NOT NULL CHECK (daily_wage > 0),  -- paise
  duration_days        SMALLINT NOT NULL CHECK (duration_days > 0),
  workers_needed       SMALLINT NOT NULL CHECK (workers_needed > 0),
  workers_filled       SMALLINT NOT NULL DEFAULT 0,
  start_date           DATE NOT NULL,
  end_date             DATE NOT NULL,
  work_start_time      TIME NOT NULL DEFAULT '08:00',
  work_end_time        TIME NOT NULL DEFAULT '18:00',
  location             GEOMETRY(Point, 4326) NOT NULL,
  location_address     TEXT NOT NULL,
  location_city        VARCHAR(100) NOT NULL,
  status               VARCHAR(20) NOT NULL DEFAULT 'active'
                         CHECK (status IN ('draft','active','paused','filled','completed','cancelled','disputed')),
  is_urgent            BOOLEAN NOT NULL DEFAULT FALSE,
  is_women_safe        BOOLEAN NOT NULL DEFAULT FALSE,
  total_escrow_amount  BIGINT NOT NULL DEFAULT 0,  -- paise
  ai_match_enabled     BOOLEAN NOT NULL DEFAULT TRUE,
  view_count           INTEGER DEFAULT 0,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_jobs_status ON jobs (status);
CREATE INDEX idx_jobs_employer ON jobs (employer_id);
CREATE INDEX idx_jobs_trade ON jobs (trade_category);
CREATE INDEX idx_jobs_location ON jobs USING GIST (location);
CREATE INDEX idx_jobs_city ON jobs (location_city);
CREATE INDEX idx_jobs_start_date ON jobs (start_date);
CREATE INDEX idx_jobs_urgent ON jobs (is_urgent) WHERE is_urgent = TRUE;
CREATE INDEX idx_jobs_women_safe ON jobs (is_women_safe) WHERE is_women_safe = TRUE;
CREATE INDEX idx_jobs_created ON jobs (created_at DESC);
-- Full-text search
CREATE INDEX idx_jobs_fts ON jobs USING GIN (to_tsvector('english', title || ' ' || description));

-- ─── JOB APPLICATIONS ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS job_applications (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id          UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  worker_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status          VARCHAR(20) NOT NULL DEFAULT 'applied'
                    CHECK (status IN ('applied','shortlisted','hired','rejected','withdrawn')),
  ai_match_score  NUMERIC(5,2) DEFAULT 0,
  applied_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (job_id, worker_id)
);

CREATE INDEX idx_apps_job ON job_applications (job_id);
CREATE INDEX idx_apps_worker ON job_applications (worker_id);
CREATE INDEX idx_apps_status ON job_applications (status);
CREATE INDEX idx_apps_score ON job_applications (ai_match_score DESC);

-- ─── ATTENDANCE / GPS ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS attendance (
  id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id               UUID NOT NULL REFERENCES jobs(id),
  worker_id            UUID NOT NULL REFERENCES users(id),
  check_in_time        TIMESTAMPTZ,
  check_out_time       TIMESTAMPTZ,
  check_in_location    GEOMETRY(Point, 4326),
  check_out_location   GEOMETRY(Point, 4326),
  hours_worked         NUMERIC(5,2),
  UNIQUE (job_id, worker_id, check_in_time::DATE)
);

CREATE INDEX idx_attendance_job ON attendance (job_id);
CREATE INDEX idx_attendance_worker ON attendance (worker_id);

-- Trigger to auto-calculate hours
CREATE OR REPLACE FUNCTION calc_hours_worked()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.check_out_time IS NOT NULL AND NEW.check_in_time IS NOT NULL THEN
    NEW.hours_worked = EXTRACT(EPOCH FROM (NEW.check_out_time - NEW.check_in_time)) / 3600;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_calc_hours
  BEFORE UPDATE ON attendance
  FOR EACH ROW EXECUTE FUNCTION calc_hours_worked();

-- ─── PAYMENTS ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS payments (
  id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id               UUID NOT NULL REFERENCES jobs(id),
  employer_id          UUID NOT NULL REFERENCES users(id),
  worker_id            UUID REFERENCES users(id),
  amount               BIGINT NOT NULL CHECK (amount > 0),       -- paise
  platform_fee         BIGINT DEFAULT 0,                          -- paise
  worker_payout        BIGINT DEFAULT 0,                          -- paise
  status               VARCHAR(20) NOT NULL DEFAULT 'pending'
                         CHECK (status IN ('pending','held_escrow','released','refunded','disputed','failed')),
  razorpay_order_id    VARCHAR(100),
  razorpay_payment_id  VARCHAR(100),
  escrow_held_at       TIMESTAMPTZ,
  released_at          TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payments_job ON payments (job_id);
CREATE INDEX idx_payments_employer ON payments (employer_id);
CREATE INDEX idx_payments_status ON payments (status);
CREATE UNIQUE INDEX idx_payments_razorpay ON payments (razorpay_order_id) WHERE razorpay_order_id IS NOT NULL;

-- ─── WALLET TRANSACTIONS ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS wallet_transactions (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES users(id),
  type          VARCHAR(30) NOT NULL
                  CHECK (type IN ('job_payment','withdrawal','referral_bonus','salary_advance','insurance_premium','refund')),
  amount        BIGINT NOT NULL,  -- paise, positive=credit, negative=debit
  balance       BIGINT NOT NULL DEFAULT 0,  -- balance after txn
  description   TEXT NOT NULL,
  reference_id  VARCHAR(100),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_wallet_user ON wallet_transactions (user_id);
CREATE INDEX idx_wallet_created ON wallet_transactions (created_at DESC);
CREATE INDEX idx_wallet_type ON wallet_transactions (type);

-- ─── REVIEWS ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reviews (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id       UUID NOT NULL REFERENCES jobs(id),
  reviewer_id  UUID NOT NULL REFERENCES users(id),
  reviewee_id  UUID NOT NULL REFERENCES users(id),
  rating       SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment      TEXT,
  is_anonymous BOOLEAN DEFAULT FALSE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (job_id, reviewer_id, reviewee_id)
);

CREATE INDEX idx_reviews_reviewee ON reviews (reviewee_id);
CREATE INDEX idx_reviews_rating ON reviews (rating);

-- Auto-update average_rating on worker/employer profiles
CREATE OR REPLACE FUNCTION update_avg_rating()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE worker_profiles wp
  SET average_rating = (SELECT COALESCE(AVG(rating),0) FROM reviews WHERE reviewee_id = NEW.reviewee_id)
  WHERE wp.user_id = NEW.reviewee_id;

  UPDATE employer_profiles ep
  SET average_rating = (SELECT COALESCE(AVG(rating),0) FROM reviews WHERE reviewee_id = NEW.reviewee_id)
  WHERE ep.user_id = NEW.reviewee_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_rating
  AFTER INSERT OR UPDATE ON reviews
  FOR EACH ROW EXECUTE FUNCTION update_avg_rating();

-- ─── CHAT ROOMS ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS chat_rooms (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id           UUID REFERENCES jobs(id),
  participant_ids  UUID[] NOT NULL,
  last_message_id  UUID,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_rooms_participants ON chat_rooms USING GIN (participant_ids);
CREATE INDEX idx_rooms_job ON chat_rooms (job_id);

-- ─── MESSAGES ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS messages (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id             UUID NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  sender_id           UUID NOT NULL REFERENCES users(id),
  content             TEXT NOT NULL DEFAULT '',
  type                VARCHAR(20) DEFAULT 'text'
                        CHECK (type IN ('text','voice','location','image','system')),
  voice_url           TEXT,
  image_url           TEXT,
  location_lat        DOUBLE PRECISION,
  location_lng        DOUBLE PRECISION,
  translated_content  JSONB DEFAULT '{}',
  is_read             BOOLEAN DEFAULT FALSE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_messages_room ON messages (room_id, created_at DESC);
CREATE INDEX idx_messages_sender ON messages (sender_id);

-- ─── NOTIFICATIONS ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       VARCHAR(30) NOT NULL,
  title      VARCHAR(200) NOT NULL,
  body       TEXT NOT NULL,
  data       JSONB DEFAULT '{}',
  is_read    BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notif_user ON notifications (user_id, created_at DESC);
CREATE INDEX idx_notif_unread ON notifications (user_id) WHERE is_read = FALSE;

-- ─── SOS ALERTS ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sos_alerts (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id           UUID NOT NULL REFERENCES users(id),
  location_lat      DOUBLE PRECISION NOT NULL,
  location_lng      DOUBLE PRECISION NOT NULL,
  location_address  TEXT,
  status            VARCHAR(20) DEFAULT 'active'
                      CHECK (status IN ('active','resolved','false_alarm')),
  resolved_at       TIMESTAMPTZ,
  resolved_by       UUID REFERENCES users(id),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sos_status ON sos_alerts (status) WHERE status = 'active';
CREATE INDEX idx_sos_user ON sos_alerts (user_id);

-- ─── CERTIFICATIONS ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS certifications (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  worker_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name                VARCHAR(200) NOT NULL,
  issuer              VARCHAR(200) NOT NULL,
  issued_date         DATE,
  expiry_date         DATE,
  document_url        TEXT,
  is_verified         BOOLEAN DEFAULT FALSE,
  ai_confidence_score NUMERIC(4,3) DEFAULT 0,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_certs_worker ON certifications (worker_id);

-- ─── DISPUTES ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS disputes (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id        UUID NOT NULL REFERENCES jobs(id),
  raised_by     UUID NOT NULL REFERENCES users(id),
  against_id    UUID NOT NULL REFERENCES users(id),
  type          VARCHAR(30) NOT NULL
                  CHECK (type IN ('payment','harassment','unsafe_workplace','fake_job','other')),
  description   TEXT NOT NULL,
  evidence_urls JSONB DEFAULT '[]',
  status        VARCHAR(20) DEFAULT 'open'
                  CHECK (status IN ('open','under_review','resolved','escalated')),
  resolution    TEXT,
  resolved_by   UUID REFERENCES users(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at   TIMESTAMPTZ
);

CREATE INDEX idx_disputes_job ON disputes (job_id);
CREATE INDEX idx_disputes_status ON disputes (status);
CREATE INDEX idx_disputes_against ON disputes (against_id);

-- ─── REFERRALS ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS referrals (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  referrer_id     UUID NOT NULL REFERENCES users(id),
  referred_phone  VARCHAR(10) NOT NULL,
  referred_user_id UUID REFERENCES users(id),
  bonus_amount    INTEGER DEFAULT 20000,  -- paise = ₹200
  status          VARCHAR(30) DEFAULT 'pending'
                    CHECK (status IN ('pending','joined','first_job_done','bonus_paid')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_referrals_referrer ON referrals (referrer_id);
CREATE UNIQUE INDEX idx_referrals_phone ON referrals (referrer_id, referred_phone);

-- ─── FRAUD REPORTS ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fraud_reports (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID UNIQUE REFERENCES users(id),
  fraud_score SMALLINT DEFAULT 0 CHECK (fraud_score BETWEEN 0 AND 100),
  signals     JSONB DEFAULT '[]',
  status      VARCHAR(20) DEFAULT 'flagged'
                CHECK (status IN ('flagged','investigating','banned','cleared')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── INSURANCE ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS insurance (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  worker_id    UUID NOT NULL REFERENCES users(id),
  type         VARCHAR(20) CHECK (type IN ('accident','medical','life')),
  cover_amount BIGINT NOT NULL,  -- paise
  premium      INTEGER NOT NULL,  -- paise/month
  start_date   DATE NOT NULL,
  end_date     DATE NOT NULL,
  nominee_id   UUID REFERENCES users(id),
  is_active    BOOLEAN DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_insurance_worker ON insurance (worker_id);

-- ─── MICRO LOANS ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS micro_loans (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  worker_id     UUID NOT NULL REFERENCES users(id),
  amount        BIGINT NOT NULL,  -- paise
  interest_rate NUMERIC(5,2) DEFAULT 0,
  emi_count     SMALLINT NOT NULL,
  emi_amount    BIGINT NOT NULL,  -- paise
  status        VARCHAR(20) DEFAULT 'pending'
                  CHECK (status IN ('pending','approved','disbursed','repaid','defaulted')),
  purpose       VARCHAR(100),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_loans_worker ON micro_loans (worker_id, status);

-- ─── EMERGENCY CONTACTS ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS emergency_contacts (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name          VARCHAR(100) NOT NULL,
  contact_phone VARCHAR(10) NOT NULL,
  relationship  VARCHAR(50),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ec_user ON emergency_contacts (user_id);

-- ─── IVR LOGS ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS ivr_logs (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  phone        VARCHAR(10) NOT NULL,
  user_id      UUID REFERENCES users(id),
  language     VARCHAR(5),
  call_sid     VARCHAR(100),
  current_step VARCHAR(100),
  action_taken VARCHAR(200),
  started_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX idx_ivr_phone ON ivr_logs (phone);

-- ─── AUDIT LOGS ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_logs (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID REFERENCES users(id),
  action      VARCHAR(100) NOT NULL,
  ip_address  INET,
  user_agent  TEXT,
  metadata    JSONB DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_user ON audit_logs (user_id, created_at DESC);
CREATE INDEX idx_audit_action ON audit_logs (action);

-- ─── SKILL ASSESSMENTS ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS skill_assessments (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  worker_id    UUID NOT NULL REFERENCES users(id),
  skill_name   VARCHAR(100) NOT NULL,
  level        VARCHAR(20) CHECK (level IN ('beginner','intermediate','professional','expert')),
  score        NUMERIC(5,2),
  assessed_by  VARCHAR(50) DEFAULT 'ai',
  video_url    TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── TRAINING MODULES ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS training_progress (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  worker_id      UUID NOT NULL REFERENCES users(id),
  course_id      VARCHAR(100) NOT NULL,
  course_name    VARCHAR(200) NOT NULL,
  progress_pct   SMALLINT DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  completed_at   TIMESTAMPTZ,
  certificate_url TEXT,
  UNIQUE (worker_id, course_id)
);

-- ─── CONSENT LOGS ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS consent_logs (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id      UUID NOT NULL REFERENCES users(id),
  consent_type VARCHAR(50) NOT NULL,
  version      VARCHAR(20) NOT NULL,
  accepted     BOOLEAN NOT NULL,
  ip_address   INET,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Auto-update updated_at trigger ──────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['users','worker_profiles','employer_profiles','jobs','job_applications','fraud_reports'] LOOP
    EXECUTE FORMAT('CREATE TRIGGER trg_updated_at_%s BEFORE UPDATE ON %s FOR EACH ROW EXECUTE FUNCTION set_updated_at()', tbl, tbl);
  END LOOP;
END $$;

-- ─── Seed: Admin user ─────────────────────────────────────────
INSERT INTO users (phone, name, role, language, kyc_status, is_active)
VALUES ('9999999999', 'KaamSetu Admin', 'super_admin', 'en', 'complete', true)
ON CONFLICT (phone) DO NOTHING;

-- ─── Views ────────────────────────────────────────────────────
CREATE OR REPLACE VIEW worker_leaderboard AS
SELECT
  wp.user_id, u.name, wp.kaam_score, wp.trade_category,
  wp.total_jobs_done, wp.average_rating, wp.location_city,
  RANK() OVER (PARTITION BY wp.location_city ORDER BY wp.kaam_score DESC) AS city_rank
FROM worker_profiles wp
JOIN users u ON u.id = wp.user_id
WHERE u.is_active = TRUE AND wp.aadhaar_verified = TRUE;

CREATE OR REPLACE VIEW job_stats AS
SELECT
  j.id, j.title, j.trade_category, j.daily_wage, j.location_city,
  j.status, j.workers_needed, j.workers_filled,
  COUNT(ja.id) AS total_applicants,
  AVG(ja.ai_match_score) AS avg_match_score
FROM jobs j
LEFT JOIN job_applications ja ON ja.job_id = j.id
GROUP BY j.id;
