-- KaamSetu — Initial Migration
-- Requires PostgreSQL 14+ with PostGIS extension

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- Enums
CREATE TYPE user_role AS ENUM ('worker','employer','admin','super_admin');
CREATE TYPE language_code AS ENUM ('hi','mr','en','ta','te','bn','kn','gu','pa');
CREATE TYPE kyc_status AS ENUM ('none','aadhaar_pending','face_pending','bank_pending','complete');
CREATE TYPE availability_status AS ENUM ('available','busy','offline');
CREATE TYPE job_status AS ENUM ('draft','active','paused','filled','completed','cancelled','disputed');
CREATE TYPE application_status AS ENUM ('applied','ai_matched','shortlisted','hired','rejected','withdrawn');
CREATE TYPE payment_status AS ENUM ('pending','held_escrow','released','refunded','disputed','failed');
CREATE TYPE dispute_status AS ENUM ('open','under_review','resolved','closed');
CREATE TYPE fraud_status AS ENUM ('flagged','investigating','cleared','banned');
CREATE TYPE sos_status AS ENUM ('active','resolved');
CREATE TYPE loan_status AS ENUM ('pending','disbursed','repaid','defaulted');
CREATE TYPE trade_category AS ENUM ('electrician','plumber','painter','driver','welder','carpenter','mason','cleaner','delivery','labour','security_guard','cook','gardener','other');
CREATE TYPE notification_type AS ENUM ('job_match','application_update','payment_released','payment_received','sos_alert','kyc_update','chat_message','schedule_reminder','training_complete','admin_broadcast');

-- Users
CREATE TABLE users (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  phone        VARCHAR(15) UNIQUE NOT NULL,
  name         VARCHAR(100) NOT NULL DEFAULT '',
  role         user_role NOT NULL,
  language     language_code NOT NULL DEFAULT 'hi',
  kyc_status   kyc_status NOT NULL DEFAULT 'none',
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_users_phone ON users(phone);
CREATE INDEX idx_users_role ON users(role);

-- Worker Profiles
CREATE TABLE worker_profiles (
  id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id              UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  trade_category       trade_category,
  skills               TEXT[] DEFAULT '{}',
  experience_years     INT NOT NULL DEFAULT 0,
  daily_rate_min       INT NOT NULL DEFAULT 0,
  daily_rate_max       INT NOT NULL DEFAULT 0,
  location_city        VARCHAR(100),
  last_location        GEOGRAPHY(POINT,4326),
  bio                  TEXT,
  profile_photo_url    TEXT,
  aadhaar_hash         TEXT,
  aadhaar_verified     BOOLEAN NOT NULL DEFAULT FALSE,
  aadhaar_name         VARCHAR(100),
  face_verified        BOOLEAN NOT NULL DEFAULT FALSE,
  bank_verified        BOOLEAN NOT NULL DEFAULT FALSE,
  bank_account         VARCHAR(20),
  bank_ifsc            CHAR(11),
  upi_id               VARCHAR(50),
  kyc_status           kyc_status NOT NULL DEFAULT 'none',
  kaam_score           INT NOT NULL DEFAULT 500,
  wallet_balance       INT NOT NULL DEFAULT 0,
  total_jobs_done      INT NOT NULL DEFAULT 0,
  average_rating       DECIMAL(3,2) NOT NULL DEFAULT 0,
  availability_status  availability_status NOT NULL DEFAULT 'available',
  last_seen            TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_worker_location ON worker_profiles USING GIST(last_location);
CREATE INDEX idx_worker_trade ON worker_profiles(trade_category);
CREATE INDEX idx_worker_city ON worker_profiles(location_city);
CREATE INDEX idx_worker_kaam_score ON worker_profiles(kaam_score DESC);
CREATE INDEX idx_worker_availability ON worker_profiles(availability_status);

-- Employer Profiles
CREATE TABLE employer_profiles (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id           UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_name      VARCHAR(200),
  business_type     VARCHAR(100),
  gst_number        VARCHAR(20),
  is_verified       BOOLEAN NOT NULL DEFAULT FALSE,
  escrow_balance    INT NOT NULL DEFAULT 0,
  average_rating    DECIMAL(3,2) NOT NULL DEFAULT 0,
  total_jobs_posted INT NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- User Devices
CREATE TABLE user_devices (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id  VARCHAR(100) NOT NULL,
  fcm_token  TEXT,
  platform   VARCHAR(20),
  last_seen  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, device_id)
);

-- Jobs
CREATE TABLE jobs (
  id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employer_id          UUID NOT NULL REFERENCES users(id),
  title                VARCHAR(100) NOT NULL,
  description          TEXT NOT NULL,
  trade_category       trade_category NOT NULL,
  skills               TEXT[] DEFAULT '{}',
  daily_wage           INT NOT NULL,
  duration_days        INT NOT NULL,
  workers_needed       INT NOT NULL,
  workers_filled       INT NOT NULL DEFAULT 0,
  start_date           DATE NOT NULL,
  end_date             DATE NOT NULL,
  work_start_time      TIME NOT NULL,
  work_end_time        TIME NOT NULL,
  location             GEOGRAPHY(POINT,4326) NOT NULL,
  location_address     TEXT NOT NULL,
  location_city        VARCHAR(100) NOT NULL,
  status               job_status NOT NULL DEFAULT 'active',
  is_urgent            BOOLEAN NOT NULL DEFAULT FALSE,
  is_women_safe        BOOLEAN NOT NULL DEFAULT FALSE,
  total_escrow_amount  INT NOT NULL DEFAULT 0,
  ai_match_enabled     BOOLEAN NOT NULL DEFAULT TRUE,
  view_count           INT NOT NULL DEFAULT 0,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_jobs_location ON jobs USING GIST(location);
CREATE INDEX idx_jobs_status ON jobs(status);
CREATE INDEX idx_jobs_city ON jobs(location_city);
CREATE INDEX idx_jobs_trade ON jobs(trade_category);
CREATE INDEX idx_jobs_urgent ON jobs(is_urgent) WHERE is_urgent = TRUE;
CREATE INDEX idx_jobs_created ON jobs(created_at DESC);

-- Job Applications
CREATE TABLE job_applications (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id         UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  worker_id      UUID NOT NULL REFERENCES users(id),
  status         application_status NOT NULL DEFAULT 'applied',
  ai_match_score DECIMAL(5,4) NOT NULL DEFAULT 0,
  applied_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(job_id, worker_id)
);
CREATE INDEX idx_applications_job ON job_applications(job_id);
CREATE INDEX idx_applications_worker ON job_applications(worker_id);

-- Attendance
CREATE TABLE attendance (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id          UUID NOT NULL REFERENCES jobs(id),
  worker_id       UUID NOT NULL REFERENCES users(id),
  date            DATE NOT NULL DEFAULT CURRENT_DATE,
  check_in_time   TIMESTAMPTZ,
  check_out_time  TIMESTAMPTZ,
  check_in_lat    DECIMAL(10,7),
  check_in_lng    DECIMAL(10,7),
  check_out_lat   DECIMAL(10,7),
  check_out_lng   DECIMAL(10,7),
  hours_worked    DECIMAL(5,2),
  UNIQUE(job_id, worker_id, date)
);
CREATE INDEX idx_attendance_job_worker ON attendance(job_id, worker_id);

-- GPS Logs
CREATE TABLE gps_logs (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  worker_id  UUID NOT NULL REFERENCES users(id),
  job_id     UUID REFERENCES jobs(id),
  lat        DECIMAL(10,7) NOT NULL,
  lng        DECIMAL(10,7) NOT NULL,
  accuracy   DECIMAL(8,2),
  logged_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_gps_worker_job ON gps_logs(worker_id, job_id);
CREATE INDEX idx_gps_logged ON gps_logs(logged_at DESC);

-- Payments
CREATE TABLE payments (
  id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id               UUID UNIQUE NOT NULL REFERENCES jobs(id),
  employer_id          UUID NOT NULL REFERENCES users(id),
  amount               INT NOT NULL,
  platform_fee         INT NOT NULL DEFAULT 0,
  worker_payout        INT NOT NULL DEFAULT 0,
  status               payment_status NOT NULL DEFAULT 'pending',
  razorpay_order_id    VARCHAR(100) UNIQUE,
  razorpay_payment_id  VARCHAR(100),
  razorpay_signature   TEXT,
  escrow_held_at       TIMESTAMPTZ,
  released_at          TIMESTAMPTZ,
  refunded_at          TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_payments_employer ON payments(employer_id);
CREATE INDEX idx_payments_status ON payments(status);

-- Wallet Transactions
CREATE TABLE wallet_transactions (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  worker_id    UUID NOT NULL REFERENCES users(id),
  type         VARCHAR(30) NOT NULL,
  amount       INT NOT NULL,
  description  TEXT,
  reference_id VARCHAR(100),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_wallet_worker ON wallet_transactions(worker_id);
CREATE INDEX idx_wallet_type ON wallet_transactions(type);

-- Micro Loans
CREATE TABLE micro_loans (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  worker_id     UUID NOT NULL REFERENCES users(id),
  amount        INT NOT NULL,
  interest_rate DECIMAL(5,2) NOT NULL DEFAULT 0,
  emi_count     INT NOT NULL DEFAULT 3,
  emi_amount    INT NOT NULL,
  status        loan_status NOT NULL DEFAULT 'pending',
  purpose       VARCHAR(100),
  disbursed_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Notifications
CREATE TABLE notifications (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       notification_type NOT NULL,
  title      VARCHAR(200) NOT NULL,
  body       TEXT NOT NULL,
  data       JSONB,
  is_read    BOOLEAN NOT NULL DEFAULT FALSE,
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notif_user_unread ON notifications(user_id, is_read) WHERE is_read = FALSE;

-- Chat Rooms
CREATE TABLE chat_rooms (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  participant_ids UUID[] NOT NULL,
  job_id          UUID REFERENCES jobs(id),
  last_message_id UUID,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_chatroom_participants ON chat_rooms USING GIN(participant_ids);

-- Messages
CREATE TABLE messages (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id      UUID NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  sender_id    UUID NOT NULL REFERENCES users(id),
  content      TEXT NOT NULL,
  type         VARCHAR(20) NOT NULL DEFAULT 'text',
  voice_url    TEXT,
  location_lat DECIMAL(10,7),
  location_lng DECIMAL(10,7),
  is_read      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_messages_room ON messages(room_id, created_at DESC);

-- Reviews
CREATE TABLE reviews (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id       UUID NOT NULL REFERENCES jobs(id),
  reviewer_id  UUID NOT NULL REFERENCES users(id),
  reviewee_id  UUID NOT NULL REFERENCES users(id),
  rating       SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment      TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(job_id, reviewer_id, reviewee_id)
);
CREATE INDEX idx_reviews_reviewee ON reviews(reviewee_id);

-- KaamScore History
CREATE TABLE kaam_scores (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  worker_id        UUID UNIQUE NOT NULL REFERENCES users(id),
  score            INT NOT NULL DEFAULT 500,
  attendance_score DECIMAL(5,2) NOT NULL DEFAULT 0,
  rating_score     DECIMAL(5,2) NOT NULL DEFAULT 0,
  punctuality_score DECIMAL(5,2) NOT NULL DEFAULT 0,
  completion_score DECIMAL(5,2) NOT NULL DEFAULT 0,
  kyc_bonus        INT NOT NULL DEFAULT 0,
  dispute_penalty  INT NOT NULL DEFAULT 0,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Training Courses
CREATE TABLE training_courses (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title         VARCHAR(200) NOT NULL,
  description   TEXT,
  trade_category trade_category,
  language      language_code NOT NULL DEFAULT 'hi',
  video_url     TEXT,
  thumbnail_url TEXT,
  duration_mins INT,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Training Enrollments
CREATE TABLE training_enrollments (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  worker_id    UUID NOT NULL REFERENCES users(id),
  course_id    UUID NOT NULL REFERENCES training_courses(id),
  completed_at TIMESTAMPTZ,
  progress_pct INT NOT NULL DEFAULT 0,
  enrolled_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(worker_id, course_id)
);

-- Certificates
CREATE TABLE certificates (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  worker_id   UUID NOT NULL REFERENCES users(id),
  skill_name  VARCHAR(100) NOT NULL,
  issued_by   VARCHAR(100) NOT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  file_url    TEXT,
  issued_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Skill Assessments
CREATE TABLE skill_assessments (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  worker_id   UUID NOT NULL REFERENCES users(id),
  skill_name  VARCHAR(100) NOT NULL,
  video_url   TEXT,
  assessed_by VARCHAR(50) NOT NULL DEFAULT 'pending_review',
  score       DECIMAL(5,2),
  feedback    TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Referrals
CREATE TABLE referrals (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  referrer_id      UUID NOT NULL REFERENCES users(id),
  referred_phone   VARCHAR(15) NOT NULL,
  referred_user_id UUID REFERENCES users(id),
  status           VARCHAR(20) NOT NULL DEFAULT 'pending',
  bonus_paid       INT NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(referrer_id, referred_phone)
);

-- Fraud Reports
CREATE TABLE fraud_reports (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id      UUID NOT NULL REFERENCES users(id),
  fraud_score  DECIMAL(5,2) NOT NULL DEFAULT 0,
  signals      JSONB,
  status       fraud_status NOT NULL DEFAULT 'flagged',
  reviewed_by  UUID REFERENCES users(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- SOS Alerts
CREATE TABLE sos_alerts (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id      UUID NOT NULL REFERENCES users(id),
  location_lat DECIMAL(10,7) NOT NULL,
  location_lng DECIMAL(10,7) NOT NULL,
  status       sos_status NOT NULL DEFAULT 'active',
  resolved_at  TIMESTAMPTZ,
  resolved_by  UUID REFERENCES users(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Emergency Contacts
CREATE TABLE emergency_contacts (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name           VARCHAR(100) NOT NULL,
  contact_phone  VARCHAR(15) NOT NULL,
  relationship   VARCHAR(50),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Audit Logs
CREATE TABLE audit_logs (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID REFERENCES users(id),
  action     VARCHAR(50) NOT NULL,
  ip_address INET,
  user_agent TEXT,
  metadata   JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_user ON audit_logs(user_id);
CREATE INDEX idx_audit_action ON audit_logs(action);
CREATE INDEX idx_audit_created ON audit_logs(created_at DESC);

-- Disputes
CREATE TABLE disputes (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id       UUID NOT NULL REFERENCES jobs(id),
  raised_by    UUID NOT NULL REFERENCES users(id),
  against_id   UUID NOT NULL REFERENCES users(id),
  reason       VARCHAR(200) NOT NULL,
  description  TEXT,
  status       dispute_status NOT NULL DEFAULT 'open',
  resolution   TEXT,
  resolved_by  UUID REFERENCES users(id),
  resolved_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Support Tickets
CREATE TABLE support_tickets (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id      UUID NOT NULL REFERENCES users(id),
  subject      VARCHAR(200) NOT NULL,
  description  TEXT NOT NULL,
  status       VARCHAR(20) NOT NULL DEFAULT 'open',
  priority     VARCHAR(20) NOT NULL DEFAULT 'normal',
  assigned_to  UUID REFERENCES users(id),
  resolved_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Full-text search
CREATE INDEX idx_jobs_search ON jobs USING GIN(to_tsvector('english', title || ' ' || description));
CREATE INDEX idx_worker_skills ON worker_profiles USING GIN(skills);

-- Update trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_upd          BEFORE UPDATE ON users          FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_worker_upd         BEFORE UPDATE ON worker_profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_employer_upd       BEFORE UPDATE ON employer_profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_jobs_upd           BEFORE UPDATE ON jobs            FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_applications_upd   BEFORE UPDATE ON job_applications FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_payments_upd       BEFORE UPDATE ON payments        FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_chatrooms_upd      BEFORE UPDATE ON chat_rooms      FOR EACH ROW EXECUTE FUNCTION update_updated_at();
