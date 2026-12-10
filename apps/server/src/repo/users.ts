import type { Role } from '@kita/core';
import type { Db } from '../db/connection';

/**
 * A user as the application sees it. The password hash never leaves the repository except for login.
 * People log in with their display name. The username column always holds the same value.
 */
export interface User {
  id: number;
  displayName: string;
  role: Role;
  jobTitle: string | null;
  /** The team of the user, or null without a team. */
  teamId: number | null;
  active: boolean;
}

interface UserRow {
  id: number;
  username: string;
  password_hash: string;
  display_name: string;
  role: Role;
  job_title: string | null;
  team_id: number | null;
  active: number;
}

function mapToUser(row: UserRow): User {
  return {
    id: row.id,
    displayName: row.display_name,
    role: row.role,
    jobTitle: row.job_title,
    teamId: row.team_id,
    active: row.active === 1,
  };
}

/** Data to create a user. passwordHash must already be a bcrypt hash. */
export interface NewUser {
  passwordHash: string;
  displayName: string;
  role: Role;
  jobTitle?: string | null;
  teamId?: number | null;
}

/** Inserts a user and returns the new id. The login name is the display name. */
export function insertUser(db: Db, user: NewUser): number {
  const result = db
    .prepare('INSERT INTO users (username, password_hash, display_name, role, job_title, team_id) VALUES (?, ?, ?, ?, ?, ?)')
    .run(user.displayName, user.passwordHash, user.displayName, user.role, user.jobTitle ?? null, user.teamId ?? null);
  return Number(result.lastInsertRowid);
}

/** Changes name, role, job title, team and active flag of a user. The login name follows the display name. */
export function updateUser(
  db: Db,
  id: number,
  changes: { displayName: string; role: Role; jobTitle: string | null; teamId: number | null; active: boolean },
): void {
  db.prepare('UPDATE users SET username = ?, display_name = ?, role = ?, job_title = ?, team_id = ?, active = ? WHERE id = ?').run(
    changes.displayName,
    changes.displayName,
    changes.role,
    changes.jobTitle,
    changes.teamId,
    changes.active ? 1 : 0,
    id,
  );
}

/** Replaces the password hash of a user. */
export function updatePasswordHash(db: Db, id: number, passwordHash: string): void {
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, id);
}

/** Returns the user with this id, or null. */
export function findUserById(db: Db, id: number): User | null {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
  return row ? mapToUser(row) : null;
}

/** Returns the user and the password hash for the login name, or null. Upper and lower case do not matter. */
export function findLoginByName(db: Db, name: string): { user: User; passwordHash: string } | null {
  const row = db.prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE').get(name) as UserRow | undefined;
  return row ? { user: mapToUser(row), passwordHash: row.password_hash } : null;
}

/** Returns true when another user already has this name. Upper and lower case do not matter. */
export function nameExists(db: Db, name: string, exceptUserId?: number): boolean {
  return db.prepare('SELECT 1 FROM users WHERE username = ? COLLATE NOCASE AND id <> ?').get(name, exceptUserId ?? -1) !== undefined;
}

/** All users sorted by name. */
export function listUsers(db: Db): User[] {
  const rows = db.prepare('SELECT * FROM users ORDER BY display_name').all() as UserRow[];
  return rows.map(mapToUser);
}

/** Active users sorted by name. */
export function listActiveUsers(db: Db): User[] {
  return listUsers(db).filter((user) => user.active);
}
