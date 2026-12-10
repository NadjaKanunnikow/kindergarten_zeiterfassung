-- Kita Sonnenschein: database schema. Balances are never stored, they are always calculated.

-- Teams that the management creates. Each person belongs to at most one team.
CREATE TABLE IF NOT EXISTS teams (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('ADMIN','TEAMLEITUNG','MITARBEITER')),
  job_title TEXT,
  team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Work model with "valid from", so that old months stay unchanged.
CREATE TABLE IF NOT EXISTS work_models (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  valid_from TEXT NOT NULL,
  vz_minutes_per_week INTEGER NOT NULL,
  vacation_days_per_year INTEGER NOT NULL DEFAULT 30,
  UNIQUE (user_id, valid_from)
);

-- Planned child time per weekday (several blocks per day are possible).
CREATE TABLE IF NOT EXISTS work_model_blocks (
  id INTEGER PRIMARY KEY,
  model_id INTEGER NOT NULL REFERENCES work_models(id) ON DELETE CASCADE,
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  start_min INTEGER NOT NULL,
  end_min INTEGER NOT NULL
);

-- Time blocks that employees enter. KIND_ANPASSUNG replaces the planned child time of that date (F07).
CREATE TABLE IF NOT EXISTS entries (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  date TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('VERFUEGUNGSZEIT','UEBERSTUNDEN','FORTBILDUNG','KIND_ANPASSUNG')),
  start_min INTEGER NOT NULL,
  end_min INTEGER NOT NULL,
  category TEXT,
  note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_entries_user_date ON entries (user_id, date);

-- Whole-day absences.
CREATE TABLE IF NOT EXISTS absences (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  date TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('URLAUB','KRANK','ENTLASTUNG','FREIZEITAUSGLEICH')),
  status TEXT NOT NULL DEFAULT 'BESTAETIGT' CHECK (status IN ('OFFEN','BESTAETIGT')),
  UNIQUE (user_id, date)
);

-- Company closures for everybody (F11).
CREATE TABLE IF NOT EXISTS closures (
  id INTEGER PRIMARY KEY,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  label TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Version history of entries and absences (F19).
CREATE TABLE IF NOT EXISTS entry_history (
  id INTEGER PRIMARY KEY,
  entity TEXT NOT NULL,
  entity_id INTEGER NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('CREATE','UPDATE','DELETE')),
  old_json TEXT,
  new_json TEXT,
  changed_by INTEGER NOT NULL REFERENCES users(id),
  changed_at TEXT NOT NULL,
  ref_date TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_history_ref_date ON entry_history (ref_date);

-- Login sessions, so that a server restart does not log everybody out.
CREATE TABLE IF NOT EXISTS sessions (
  sid TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
