import Database from 'better-sqlite3';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { openDatabase } from '../src/db/connection';
import { seedDatabase } from '../src/db/seedData';
import { createBackup } from '../src/jobs/backup';
import { deleteExpiredData } from '../src/jobs/retention';
import { insertAbsences, listAbsences } from '../src/repo/absences';
import { insertEntry, listEntries } from '../src/repo/entries';
import { actorOf, at, createSeededDb } from './helpers';

describe('retention (F06)', () => {
  it('T19: today 01.12.2026 → Eintrag 30.11.2024 gelöscht, 02.12.2024 bleibt', () => {
    // Arrange
    const db = createSeededDb();
    const anna = actorOf(db, 'Anna Test');
    const now = '2024-12-02T10:00:00.000Z';
    insertEntry(db, anna.id, { date: '2024-11-29', kind: 'VERFUEGUNGSZEIT', startMin: at(15), endMin: at(16), category: 'Einkauf' }, anna.id, now);
    insertEntry(db, anna.id, { date: '2024-11-30', kind: 'VERFUEGUNGSZEIT', startMin: at(15), endMin: at(16), category: 'Einkauf' }, anna.id, now);
    insertEntry(db, anna.id, { date: '2024-12-02', kind: 'VERFUEGUNGSZEIT', startMin: at(15), endMin: at(16), category: 'Einkauf' }, anna.id, now);
    insertAbsences(db, anna.id, ['2024-11-28', '2024-12-03'], 'URLAUB', 'BESTAETIGT', anna.id, now);

    // Act
    const result = deleteExpiredData(db, '2026-12-01');

    // Assert
    expect(result.cutoffDate).toBe('2024-12-01');
    expect(listEntries(db, anna.id).map((entry) => entry.date)).toEqual(['2024-12-02']);
    expect(listAbsences(db, anna.id).map((absence) => absence.date)).toEqual(['2024-12-03']);
    expect(db.prepare('SELECT COUNT(*) AS count FROM entry_history WHERE ref_date < ?').get('2024-12-01')).toEqual({ count: 0 });
    expect(result.history).toBe(3);
  });
});

describe('backup (N07)', () => {
  it('T30: createBackup() enthält alle Tabellen und Zeilen', () => {
    // Arrange
    const db = createSeededDb();
    const anna = actorOf(db, 'Anna Test');
    insertEntry(db, anna.id, { date: '2026-11-16', kind: 'VERFUEGUNGSZEIT', startMin: at(15), endMin: at(16), category: 'Einkauf' }, anna.id, '2026-11-16T15:00:00.000Z');
    db.prepare("INSERT INTO closures (start_date, end_date, label) VALUES ('2026-07-20', '2026-07-31', 'Sommer')").run();
    const tables = ['teams', 'users', 'work_models', 'work_model_blocks', 'entries', 'absences', 'closures', 'settings', 'entry_history'];

    // Act
    const backup = new Database(createBackup(db));

    // Assert
    for (const table of tables) {
      const original = db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all();
      const copy = backup.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all();
      expect(copy, table).toEqual(original);
    }
    expect(backup.prepare('SELECT COUNT(*) AS count FROM users').get()).toEqual({ count: 4 });
  });

  it('T30b: createBackup() works for a database file in WAL mode and leaves out sessions', () => {
    // Arrange
    const workDir = mkdtempSync(path.join(tmpdir(), 'kita-test-'));
    const db = openDatabase(path.join(workDir, 'kita.db'));
    seedDatabase(db, '2026-01-01', 'Testpasswort123');
    db.prepare("INSERT INTO sessions (sid, data, expires_at) VALUES ('abc', '{}', 9999999999999)").run();

    try {
      // Act
      const backup = new Database(createBackup(db));

      // Assert
      expect(db.pragma('journal_mode', { simple: true })).toBe('wal');
      expect(backup.prepare('SELECT COUNT(*) AS count FROM users').get()).toEqual({ count: 4 });
      expect(backup.prepare('SELECT COUNT(*) AS count FROM sessions').get()).toEqual({ count: 0 });
      backup.close();
    } finally {
      db.close();
      rmSync(workDir, { recursive: true, force: true });
    }
  });
});
