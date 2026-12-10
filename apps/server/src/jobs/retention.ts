import { retentionCutoff } from '@kita/core';
import type { Db } from '../db/connection';
import { getRetentionMonths } from '../repo/settings';

/** Number of deleted rows per table. */
export interface RetentionResult {
  cutoffDate: string;
  entries: number;
  absences: number;
  history: number;
}

/** Deletes entries, absences and history whose date is older than the retention period (F06). */
export function deleteExpiredData(db: Db, today: string): RetentionResult {
  const cutoffDate = retentionCutoff(today, getRetentionMonths(db));
  const run = db.transaction(() => ({
    cutoffDate,
    entries: db.prepare('DELETE FROM entries WHERE date < ?').run(cutoffDate).changes,
    absences: db.prepare('DELETE FROM absences WHERE date < ?').run(cutoffDate).changes,
    history: db.prepare('DELETE FROM entry_history WHERE ref_date < ?').run(cutoffDate).changes,
  }));
  return run();
}

const ONE_HOUR_MS = 60 * 60 * 1000;

/** Runs the deletion now and then every hour. It only deletes something once the date changed. */
export function scheduleRetention(db: Db, today: () => string, log: (message: string) => void): NodeJS.Timeout {
  const runOnce = (): void => {
    const result = deleteExpiredData(db, today());
    if (result.entries + result.absences + result.history > 0) {
      log(`Löschfrist: ${result.entries} Einträge, ${result.absences} Abwesenheiten, ${result.history} Verlaufszeilen vor ${result.cutoffDate} gelöscht.`);
    }
  };
  runOnce();
  return setInterval(runOnce, ONE_HOUR_MS);
}
