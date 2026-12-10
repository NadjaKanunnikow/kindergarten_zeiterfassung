import type { Absence, AbsenceStatus, AbsenceType } from '@kita/core';
import type { Db } from '../db/connection';
import { insertHistory } from './history';

/** An absence together with its owner. */
export interface StoredAbsence extends Absence {
  id: number;
  userId: number;
}

interface AbsenceRow {
  id: number;
  user_id: number;
  date: string;
  type: AbsenceType;
  status: AbsenceStatus;
}

function mapToAbsence(row: AbsenceRow): StoredAbsence {
  return { id: row.id, userId: row.user_id, date: row.date, type: row.type, status: row.status };
}

/** Returns the absence with this id, or null. */
export function findAbsenceById(db: Db, id: number): StoredAbsence | null {
  const row = db.prepare('SELECT * FROM absences WHERE id = ?').get(id) as AbsenceRow | undefined;
  return row ? mapToAbsence(row) : null;
}

/** Absences of a user between two dates (inclusive), sorted by date. */
export function listAbsences(db: Db, userId: number, fromDate = '0000-01-01', toDate = '9999-12-31'): StoredAbsence[] {
  const rows = db
    .prepare('SELECT * FROM absences WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date')
    .all(userId, fromDate, toDate) as AbsenceRow[];
  return rows.map(mapToAbsence);
}

/** Inserts whole-day absences for several dates in one transaction and writes the history. */
export function insertAbsences(
  db: Db,
  userId: number,
  dates: readonly string[],
  type: AbsenceType,
  status: AbsenceStatus,
  changedBy: number,
  now: string,
): StoredAbsence[] {
  const insert = db.transaction(() =>
    dates.map((date) => {
      const result = db.prepare('INSERT INTO absences (user_id, date, type, status) VALUES (?, ?, ?, ?)').run(userId, date, type, status);
      const created = findAbsenceById(db, Number(result.lastInsertRowid)) as StoredAbsence;
      insertHistory(db, { entity: 'absence', entityId: created.id, action: 'CREATE', oldValue: null, newValue: created, changedBy, changedAt: now, refDate: date });
      return created;
    }),
  );
  return insert();
}

/** Sets the status of an absence (F23) and writes the history. */
export function updateAbsenceStatus(db: Db, id: number, status: AbsenceStatus, changedBy: number, now: string): void {
  const update = db.transaction(() => {
    const previous = findAbsenceById(db, id) as StoredAbsence;
    db.prepare('UPDATE absences SET status = ? WHERE id = ?').run(status, id);
    insertHistory(db, { entity: 'absence', entityId: id, action: 'UPDATE', oldValue: previous, newValue: { ...previous, status }, changedBy, changedAt: now, refDate: previous.date });
  });
  update();
}

/** Deletes an absence and keeps the old version in the history. */
export function deleteAbsence(db: Db, id: number, changedBy: number, now: string): void {
  const remove = db.transaction(() => {
    const previous = findAbsenceById(db, id) as StoredAbsence;
    db.prepare('DELETE FROM absences WHERE id = ?').run(id);
    insertHistory(db, { entity: 'absence', entityId: id, action: 'DELETE', oldValue: previous, newValue: null, changedBy, changedAt: now, refDate: previous.date });
  });
  remove();
}

/** Open absences of all users that wait for confirmation (F23). */
export function listOpenAbsences(db: Db): StoredAbsence[] {
  const rows = db.prepare("SELECT * FROM absences WHERE status = 'OFFEN' ORDER BY date").all() as AbsenceRow[];
  return rows.map(mapToAbsence);
}
