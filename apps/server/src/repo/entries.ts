import type { Entry, EntryInput } from '@kita/core';
import type { Db } from '../db/connection';
import { insertHistory } from './history';

/** An entry together with its owner. */
export interface StoredEntry extends Entry {
  id: number;
  userId: number;
}

interface EntryRow {
  id: number;
  user_id: number;
  date: string;
  kind: Entry['kind'];
  start_min: number;
  end_min: number;
  category: string | null;
  note: string | null;
}

function mapToEntry(row: EntryRow): StoredEntry {
  return {
    id: row.id,
    userId: row.user_id,
    date: row.date,
    kind: row.kind,
    startMin: row.start_min,
    endMin: row.end_min,
    category: row.category,
    note: row.note,
  };
}

/** Values that are stored for an entry. A category is only kept for kinds with a dropdown. */
function storedValues(input: EntryInput): { category: string | null; note: string | null } {
  const usesCategory = input.kind === 'VERFUEGUNGSZEIT' || input.kind === 'UEBERSTUNDEN';
  return { category: usesCategory ? (input.category ?? null) : null, note: input.note ? input.note : null };
}

/** Returns the entry with this id, or null. */
export function findEntryById(db: Db, id: number): StoredEntry | null {
  const row = db.prepare('SELECT * FROM entries WHERE id = ?').get(id) as EntryRow | undefined;
  return row ? mapToEntry(row) : null;
}

/** Entries of a user between two dates (inclusive), sorted by date and start. */
export function listEntries(db: Db, userId: number, fromDate = '0000-01-01', toDate = '9999-12-31'): StoredEntry[] {
  const rows = db
    .prepare('SELECT * FROM entries WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date, start_min')
    .all(userId, fromDate, toDate) as EntryRow[];
  return rows.map(mapToEntry);
}

/** Inserts an entry and writes the history. Returns the new entry. */
export function insertEntry(db: Db, userId: number, input: EntryInput, changedBy: number, now: string): StoredEntry {
  const insert = db.transaction(() => {
    const values = storedValues(input);
    const result = db
      .prepare(
        'INSERT INTO entries (user_id, date, kind, start_min, end_min, category, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(userId, input.date, input.kind, input.startMin, input.endMin, values.category, values.note, now, now);
    const created = findEntryById(db, Number(result.lastInsertRowid)) as StoredEntry;
    insertHistory(db, { entity: 'entry', entityId: created.id, action: 'CREATE', oldValue: null, newValue: created, changedBy, changedAt: now, refDate: created.date });
    return created;
  });
  return insert();
}

/** Changes an entry and keeps the old version in the history (F19). Returns the changed entry. */
export function updateEntry(db: Db, id: number, input: EntryInput, changedBy: number, now: string): StoredEntry {
  const update = db.transaction(() => {
    const previous = findEntryById(db, id) as StoredEntry;
    const values = storedValues(input);
    db.prepare('UPDATE entries SET date = ?, kind = ?, start_min = ?, end_min = ?, category = ?, note = ?, updated_at = ? WHERE id = ?').run(
      input.date,
      input.kind,
      input.startMin,
      input.endMin,
      values.category,
      values.note,
      now,
      id,
    );
    const changed = findEntryById(db, id) as StoredEntry;
    insertHistory(db, { entity: 'entry', entityId: id, action: 'UPDATE', oldValue: previous, newValue: changed, changedBy, changedAt: now, refDate: previous.date });
    return changed;
  });
  return update();
}

/** Deletes an entry and keeps the old version in the history. */
export function deleteEntry(db: Db, id: number, changedBy: number, now: string): void {
  const remove = db.transaction(() => {
    const previous = findEntryById(db, id) as StoredEntry;
    db.prepare('DELETE FROM entries WHERE id = ?').run(id);
    insertHistory(db, { entity: 'entry', entityId: id, action: 'DELETE', oldValue: previous, newValue: null, changedBy, changedAt: now, refDate: previous.date });
  });
  remove();
}
