import { DEFAULT_DEADLINE_DAY, DEFAULT_RETENTION_MONTHS } from '@kita/core';
import type { Db } from '../db/connection';

const DEADLINE_KEY = 'nachtragsfrist_tag';
const RETENTION_KEY = 'retention_months';

function readNumberSetting(db: Db, key: string, fallback: number): number {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
  const value = Number(row?.value);
  return Number.isInteger(value) ? value : fallback;
}

/** Day of the following month up to which entries can be changed (F18). 0 = no limit. */
export function getDeadlineDay(db: Db): number {
  return readNumberSetting(db, DEADLINE_KEY, DEFAULT_DEADLINE_DAY);
}

/** Stores the deadline day. */
export function setDeadlineDay(db: Db, deadlineDay: number): void {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(DEADLINE_KEY, String(deadlineDay));
}

/** Months after which data is deleted (F06). */
export function getRetentionMonths(db: Db): number {
  return readNumberSetting(db, RETENTION_KEY, DEFAULT_RETENTION_MONTHS);
}
