import Database from 'better-sqlite3';
import { readFileSync } from 'node:fs';
import { DEFAULT_DEADLINE_DAY, DEFAULT_RETENTION_MONTHS } from '@kita/core';

export type Db = Database.Database;

const schemaSql = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

/** Default settings that exist after the first start. */
export const DEFAULT_SETTINGS: Record<string, string> = {
  nachtragsfrist_tag: String(DEFAULT_DEADLINE_DAY),
  retention_months: String(DEFAULT_RETENTION_MONTHS),
};

/** Opens a database file (or ":memory:" for tests) and creates all tables. */
export function openDatabase(filename: string): Db {
  const db = new Database(filename);
  db.pragma('foreign_keys = ON');
  if (filename !== ':memory:') {
    db.pragma('journal_mode = WAL');
  }
  migrate(db);
  return db;
}

/** Creates missing tables and default settings. Safe to run on every start. */
export function migrate(db: Db): void {
  db.exec(schemaSql);
  addTeamColumn(db);
  const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    insertSetting.run(key, value);
  }
  syncLoginNames(db);
}

/** Older databases have no team column. CREATE TABLE IF NOT EXISTS does not add it. */
function addTeamColumn(db: Db): void {
  const columns = db.prepare('PRAGMA table_info(users)').all() as { name: string }[];
  if (!columns.some((column) => column.name === 'team_id')) {
    db.exec('ALTER TABLE users ADD COLUMN team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL');
  }
}

/** Older databases had a separate username. Now the name is the login name. A name used twice keeps its old username. */
function syncLoginNames(db: Db): void {
  db.prepare(
    `UPDATE users SET username = display_name
     WHERE username <> display_name
       AND NOT EXISTS (SELECT 1 FROM users other WHERE other.id <> users.id AND other.username = users.display_name COLLATE NOCASE)
       AND (SELECT COUNT(*) FROM users same WHERE same.display_name = users.display_name COLLATE NOCASE) = 1`,
  ).run();
}
