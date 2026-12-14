-- Trilumina PeopleOS — Turso / libSQL Schema

CREATE TABLE IF NOT EXISTS employees (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  rbac_role TEXT NOT NULL DEFAULT 'Employee',
  job_role TEXT NOT NULL,
  department TEXT NOT NULL,
  practice TEXT NOT NULL,
  phone TEXT,
  location TEXT,
  work_mode TEXT,
  employment_type TEXT,
  status TEXT,
  join_date TEXT,
  manager_id TEXT,
  avatar_color TEXT,
  profile_image TEXT,
  pan_image TEXT,
  aadhaar_image TEXT,
  skills_json TEXT NOT NULL DEFAULT '[]',
  bio TEXT,
  emergency_contact_json TEXT NOT NULL DEFAULT '{}',
  ctc_annual INTEGER NOT NULL DEFAULT 0,
  leave_balance_json TEXT NOT NULL DEFAULT '{}',
  statutory_json TEXT NOT NULL DEFAULT '{}',
  is_active INTEGER NOT NULL DEFAULT 1,
  token_version INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS attendance_logs (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  date TEXT NOT NULL,
  clock_in TEXT,
  clock_out TEXT,
  hours TEXT,
  mode TEXT,
  status TEXT,
  note TEXT,
  break_started_at TEXT DEFAULT '',
  break_minutes INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS leave_requests (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  type TEXT NOT NULL,
  from_date TEXT NOT NULL,
  to_date TEXT NOT NULL,
  days INTEGER NOT NULL,
  reason TEXT,
  status TEXT NOT NULL,
  applied_on TEXT,
  approver_id TEXT
);

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  uploaded_by TEXT,
  uploaded_at TEXT,
  size TEXT,
  format TEXT,
  status TEXT,
  access_level TEXT,
  expiry_date TEXT,
  summary TEXT,
  file_name TEXT,
  mime_type TEXT,
  file_data TEXT
);

CREATE TABLE IF NOT EXISTS payslips (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  month TEXT NOT NULL,
  pay_date TEXT,
  paid_days INTEGER,
  lop_days INTEGER,
  bank_ref TEXT,
  earnings_json TEXT NOT NULL,
  deductions_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  priority TEXT NOT NULL,
  status TEXT NOT NULL,
  requester_id TEXT NOT NULL,
  assignee_id TEXT,
  created_at TEXT,
  sla_due TEXT,
  description TEXT,
  comments_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS objectives (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  department TEXT NOT NULL,
  cycle TEXT NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0,
  confidence TEXT NOT NULL,
  key_results_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  reviewer_id TEXT NOT NULL,
  cycle TEXT NOT NULL,
  status TEXT NOT NULL,
  overall_rating REAL NOT NULL,
  competencies_json TEXT NOT NULL,
  self_summary TEXT,
  manager_notes TEXT
);

CREATE TABLE IF NOT EXISTS timesheets (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  date TEXT NOT NULL,
  project TEXT NOT NULL,
  task TEXT NOT NULL,
  hours REAL NOT NULL,
  billable INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS onboarding (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  track_name TEXT NOT NULL,
  target_date TEXT,
  steps_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  serial TEXT,
  assigned_to TEXT NOT NULL,
  assigned_date TEXT,
  condition TEXT,
  warranty_end TEXT
);

CREATE TABLE IF NOT EXISTS rbac_roles (
  role_name TEXT PRIMARY KEY,
  badge TEXT NOT NULL,
  description TEXT,
  permissions_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS security_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  settings_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  timestamp TEXT NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT,
  severity TEXT,
  ip TEXT
);

CREATE TABLE IF NOT EXISTS holidays (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  declared_by TEXT,
  is_declared INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS wfh_activity (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  date TEXT NOT NULL,
  work_mode TEXT NOT NULL,
  active_seconds INTEGER NOT NULL DEFAULT 0,
  idle_seconds INTEGER NOT NULL DEFAULT 0,
  mouse_events INTEGER NOT NULL DEFAULT 0,
  key_events INTEGER NOT NULL DEFAULT 0,
  last_active_at TEXT,
  status TEXT NOT NULL DEFAULT 'Active',
  active_app TEXT DEFAULT '',
  window_title TEXT DEFAULT '',
  screen_info TEXT DEFAULT '',
  device_host TEXT DEFAULT '',
  tracker_source TEXT DEFAULT 'Web Tab',
  updated_at_ms INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS todos (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  title TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'Medium',
  due_date TEXT,
  done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  company TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  source TEXT NOT NULL DEFAULT 'Inbound',
  stage TEXT NOT NULL DEFAULT 'New',
  value_inr INTEGER NOT NULL DEFAULT 0,
  owner_id TEXT,
  follow_up TEXT,
  notes TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS task_sheet (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  lead_id TEXT DEFAULT '',
  assignee_id TEXT,
  category TEXT NOT NULL DEFAULT 'CRM Follow-Up',
  priority TEXT NOT NULL DEFAULT 'Medium',
  status TEXT NOT NULL DEFAULT 'Pending',
  due_date TEXT,
  hours_spent REAL NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_by TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS early_logout_requests (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  attendance_id TEXT,
  shift_date TEXT NOT NULL,
  requested_time TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending',
  deduction_pct REAL NOT NULL DEFAULT 4.55,
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL
);
