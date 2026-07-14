-- KaamSetu — Development Seed Data
-- Run after migration

-- Admin user
INSERT INTO users (id, phone, name, role, language, kyc_status, is_active) VALUES
  ('00000000-0000-0000-0000-000000000001', '9999900001', 'Admin User',      'super_admin', 'en', 'complete', TRUE),
  ('00000000-0000-0000-0000-000000000002', '9999900002', 'Rajesh Kumar',    'worker',      'hi', 'complete', TRUE),
  ('00000000-0000-0000-0000-000000000003', '9999900003', 'Priya Sharma',    'worker',      'mr', 'complete', TRUE),
  ('00000000-0000-0000-0000-000000000004', '9999900004', 'Vikram Constructions', 'employer','en', 'none',   TRUE),
  ('00000000-0000-0000-0000-000000000005', '9999900005', 'Sita Devi',       'worker',      'hi', 'face_pending', TRUE)
ON CONFLICT (phone) DO NOTHING;

-- Worker profiles
INSERT INTO worker_profiles (user_id, trade_category, skills, experience_years, daily_rate_min, daily_rate_max, location_city, kaam_score, wallet_balance, availability_status, aadhaar_verified, face_verified, bank_verified, kyc_status)
VALUES
  ('00000000-0000-0000-0000-000000000002', 'electrician', ARRAY['wiring','panel_board','AC_fitting'], 5, 60000, 90000, 'Nagpur',  780, 250000, 'available', TRUE, TRUE, TRUE, 'complete'),
  ('00000000-0000-0000-0000-000000000003', 'plumber',     ARRAY['pipe_fitting','drainage','pump'],    3, 50000, 75000, 'Nagpur',  620, 150000, 'available', TRUE, TRUE, TRUE, 'complete'),
  ('00000000-0000-0000-0000-000000000005', 'painter',     ARRAY['interior','exterior','texture'],     2, 40000, 60000, 'Nagpur',  490,      0, 'offline',   TRUE, FALSE, FALSE, 'face_pending')
ON CONFLICT (user_id) DO NOTHING;

-- Employer profile
INSERT INTO employer_profiles (user_id, company_name, business_type, is_verified, escrow_balance)
VALUES ('00000000-0000-0000-0000-000000000004', 'Vikram Constructions Pvt Ltd', 'construction', TRUE, 0)
ON CONFLICT (user_id) DO NOTHING;

-- Sample job
INSERT INTO jobs (id, employer_id, title, description, trade_category, skills, daily_wage, duration_days, workers_needed, start_date, end_date, work_start_time, work_end_time, location, location_address, location_city, status, is_urgent)
VALUES (
  '10000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000004',
  'Electrician needed for commercial complex',
  'Need experienced electrician for wiring and panel board installation at new commercial complex. 6 floors.',
  'electrician', ARRAY['wiring','panel_board'],
  85000, 15, 2,
  CURRENT_DATE + INTERVAL '2 days',
  CURRENT_DATE + INTERVAL '17 days',
  '08:00', '17:00',
  ST_SetSRID(ST_MakePoint(79.0882, 21.1458), 4326),
  'Dharampeth, Nagpur', 'Nagpur',
  'active', TRUE
) ON CONFLICT (id) DO NOTHING;

-- Training courses
INSERT INTO training_courses (title, description, trade_category, language, duration_mins) VALUES
  ('Basic Electrical Safety', 'Learn fundamental electrical safety practices for site work', 'electrician', 'hi', 45),
  ('Plumbing Fundamentals', 'Core plumbing skills: pipe joining, drainage systems', 'plumber', 'hi', 60),
  ('Safe Painting Techniques', 'Interior and exterior painting best practices', 'painter', 'hi', 40),
  ('Digital Payments for Workers', 'How to use UPI, check wallet balance, withdraw earnings', NULL, 'hi', 30),
  ('Labour Rights & Safety', 'Know your rights at the workplace', NULL, 'hi', 35),
  ('Basic Electrical Safety (English)', 'Electrical safety for English-speaking workers', 'electrician', 'en', 45)
ON CONFLICT DO NOTHING;
