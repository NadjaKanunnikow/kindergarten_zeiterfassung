import type { Db } from '../db/connection';

export type HistoryEntity = 'entry' | 'absence';
export type HistoryAction = 'CREATE' | 'UPDATE' | 'DELETE';

/** One saved version of an entry or absence (F19). */
export interface HistoryRecord {
  id: number;
  entity: HistoryEntity;
  entityId: number;
  action: HistoryAction;
  oldJson: string | null;
  newJson: string | null;
  changedBy: number;
  changedAt: string;
  refDate: string;
}

/** Data of one change that is written to the history. */
export interface HistoryChange {
  entity: HistoryEntity;
  entityId: number;
  action: HistoryAction;
  oldValue: unknown;
  newValue: unknown;
  changedBy: number;
  changedAt: string;
  refDate: string;
}

/** Writes one change to the history. Call it inside the same transaction as the change. */
export function insertHistory(db: Db, change: HistoryChange): void {
  db.prepare(
    'INSERT INTO entry_history (entity, entity_id, action, old_json, new_json, changed_by, changed_at, ref_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(
    change.entity,
    change.entityId,
    change.action,
    change.oldValue === null ? null : JSON.stringify(change.oldValue),
    change.newValue === null ? null : JSON.stringify(change.newValue),
    change.changedBy,
    change.changedAt,
    change.refDate,
  );
}

/** History of one entry or absence, oldest first. */
export function listHistory(db: Db, entity: HistoryEntity, entityId: number): HistoryRecord[] {
  const rows = db
    .prepare('SELECT * FROM entry_history WHERE entity = ? AND entity_id = ? ORDER BY id')
    .all(entity, entityId) as Array<{
    id: number;
    entity: HistoryEntity;
    entity_id: number;
    action: HistoryAction;
    old_json: string | null;
    new_json: string | null;
    changed_by: number;
    changed_at: string;
    ref_date: string;
  }>;
  return rows.map((row) => ({
    id: row.id,
    entity: row.entity,
    entityId: row.entity_id,
    action: row.action,
    oldJson: row.old_json,
    newJson: row.new_json,
    changedBy: row.changed_by,
    changedAt: row.changed_at,
    refDate: row.ref_date,
  }));
}
