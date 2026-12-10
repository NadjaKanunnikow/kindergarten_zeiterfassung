import Database from 'better-sqlite3';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Db } from '../db/connection';

/** Creates a complete copy of the database as SQLite file content (N07). Login sessions are left out. */
export function createBackup(db: Db): Buffer {
  const workDir = mkdtempSync(path.join(tmpdir(), 'kita-backup-'));
  const copyFile = path.join(workDir, 'backup.db');
  try {
    // VACUUM INTO also works for a database in WAL mode, unlike serialize().
    db.prepare('VACUUM INTO ?').run(copyFile);
    const copy = new Database(copyFile);
    try {
      copy.pragma('journal_mode = DELETE');
      copy.prepare('DELETE FROM sessions').run();
      copy.exec('VACUUM');
    } finally {
      copy.close();
    }
    return readFileSync(copyFile);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

/** File name for a backup download, e.g. "kita-zeiten-2026-12-04.db". */
export function backupFileName(today: string): string {
  return `kita-zeiten-${today}.db`;
}
