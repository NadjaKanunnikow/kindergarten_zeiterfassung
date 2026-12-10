import type { Closure, ClosureInput } from '@kita/core';
import type { Db } from '../db/connection';

interface ClosureRow {
  id: number;
  start_date: string;
  end_date: string;
  label: string;
}

/** All company closures, sorted by start date. */
export function listClosures(db: Db): Closure[] {
  const rows = db.prepare('SELECT * FROM closures ORDER BY start_date').all() as ClosureRow[];
  return rows.map((row) => ({ id: row.id, startDate: row.start_date, endDate: row.end_date, label: row.label }));
}

/** Inserts a company closure and returns the new id. */
export function insertClosure(db: Db, closure: ClosureInput): number {
  const result = db.prepare('INSERT INTO closures (start_date, end_date, label) VALUES (?, ?, ?)').run(closure.startDate, closure.endDate, closure.label);
  return Number(result.lastInsertRowid);
}

/** Deletes a company closure. Returns false when it did not exist. */
export function deleteClosure(db: Db, id: number): boolean {
  return db.prepare('DELETE FROM closures WHERE id = ?').run(id).changes > 0;
}
