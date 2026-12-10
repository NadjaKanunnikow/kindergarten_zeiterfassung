import type { Db } from '../db/connection';

/** A team that the management created. */
export interface Team {
  id: number;
  name: string;
}

/** All teams sorted by name. */
export function listTeams(db: Db): Team[] {
  return db.prepare('SELECT id, name FROM teams ORDER BY name').all() as Team[];
}

/** Returns the team with this id, or null. */
export function findTeamById(db: Db, id: number): Team | null {
  const team = db.prepare('SELECT id, name FROM teams WHERE id = ?').get(id) as Team | undefined;
  return team ?? null;
}

/** Returns true when another team already has this name. Upper and lower case do not matter. */
export function teamNameExists(db: Db, name: string, exceptTeamId?: number): boolean {
  return db.prepare('SELECT 1 FROM teams WHERE name = ? COLLATE NOCASE AND id <> ?').get(name, exceptTeamId ?? -1) !== undefined;
}

/** Inserts a team and returns the new id. */
export function insertTeam(db: Db, name: string): number {
  return Number(db.prepare('INSERT INTO teams (name) VALUES (?)').run(name).lastInsertRowid);
}

/** Renames a team. */
export function renameTeam(db: Db, id: number, name: string): void {
  db.prepare('UPDATE teams SET name = ? WHERE id = ?').run(name, id);
}

/** Deletes a team. Its members keep their accounts and have no team afterwards. Returns false when the team does not exist. */
export function deleteTeam(db: Db, id: number): boolean {
  return db.prepare('DELETE FROM teams WHERE id = ?').run(id).changes > 0;
}
