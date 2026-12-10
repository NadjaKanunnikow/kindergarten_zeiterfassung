import { dailyTargetMinutes, findModelForDate, formatDuration } from '@kita/core';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { authenticate } from '../src/auth';
import { migrate, openDatabase } from '../src/db/connection';
import { loadPersonData } from '../src/repo/personData';
import { findUserById } from '../src/repo/users';
import { addWorkModel, changeUser, createUser } from '../src/services/userService';
import { at, createSeededDb } from './helpers';

const annaModelInput = {
  validFrom: '2026-01-01',
  vzMinutesPerWeek: 120,
  vacationDaysPerYear: 30,
  blocks: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, startMin: at(8), endMin: at(13) })),
};

describe('userService (F04)', () => {
  it('T1: Anna anlegen → Tagesarbeitszeit 5:24, Anzeige "5 Std. 24 Min."', () => {
    // Arrange
    const db = openDatabase(':memory:');

    // Act
    const anna = createUser(db, { displayName: 'Anna Test', role: 'MITARBEITER', jobTitle: 'Zweitkraft', password: 'Startpasswort1' });
    addWorkModel(db, anna.id, annaModelInput);
    const model = findModelForDate(loadPersonData(db, anna.id).models, '2026-03-02');

    // Assert
    expect(model).not.toBeNull();
    expect(dailyTargetMinutes(model!)).toBe(324);
    expect(formatDuration(dailyTargetMinutes(model!))).toBe('5 Std. 24 Min.');
  });

  it('rejects a name that already exists, also in other case', () => {
    // Arrange
    const db = createSeededDb();

    // Act & Assert
    expect(() => createUser(db, { displayName: 'anna test', role: 'MITARBEITER', password: 'Startpasswort1' })).toThrow('gibt es schon');
  });

  it('keeps the old model for old months when a new model starts', () => {
    // Arrange
    const db = openDatabase(':memory:');
    const anna = createUser(db, { displayName: 'Anna Test', role: 'MITARBEITER', password: 'Startpasswort1' });
    addWorkModel(db, anna.id, annaModelInput);

    // Act
    const models = addWorkModel(db, anna.id, { ...annaModelInput, validFrom: '2026-08-01', vzMinutesPerWeek: 240 });

    // Assert
    expect(models).toHaveLength(2);
    expect(findModelForDate(models, '2026-07-31')?.vzMinutesPerWeek).toBe(120);
    expect(findModelForDate(models, '2026-08-01')?.vzMinutesPerWeek).toBe(240);
  });

  it('changes name and role and deactivates a user', () => {
    // Arrange
    const db = createSeededDb();
    const anna = createUser(db, { displayName: 'Anna Zweite', role: 'MITARBEITER', password: 'Startpasswort1' });

    // Act
    const changed = changeUser(db, anna.id, { displayName: 'Anna Test-Neu', role: 'TEAMLEITUNG', jobTitle: null, active: false });

    // Assert
    expect(changed).toMatchObject({ displayName: 'Anna Test-Neu', role: 'TEAMLEITUNG', active: false });
  });

  it('uses the new name as login name after renaming', () => {
    // Arrange
    const db = createSeededDb();
    const anna = createUser(db, { displayName: 'Anna Zweite', role: 'MITARBEITER', password: 'Startpasswort1' });

    // Act
    changeUser(db, anna.id, { displayName: 'Anna Neu', role: 'MITARBEITER', jobTitle: null, active: true });

    // Assert
    expect(authenticate(db, 'Anna Neu', 'Startpasswort1')?.id).toBe(anna.id);
    expect(authenticate(db, 'Anna Zweite', 'Startpasswort1')).toBeNull();
  });

  it('adds the team column to an old database without teams', () => {
    // Arrange
    const db = new Database(':memory:');
    db.exec(`CREATE TABLE users (
      id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, display_name TEXT NOT NULL,
      role TEXT NOT NULL, job_title TEXT, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (datetime('now')))`);
    db.prepare("INSERT INTO users (username, password_hash, display_name, role) VALUES ('Anna Test', 'x', 'Anna Test', 'MITARBEITER')").run();

    // Act
    migrate(db);

    // Assert
    expect(findUserById(db, 1)?.teamId).toBeNull();
  });

  it('turns an old separate username into the name when the database opens', () => {
    // Arrange
    const db = createSeededDb();
    db.prepare("UPDATE users SET username = 'anna' WHERE display_name = 'Anna Test'").run();

    // Act
    migrate(db);

    // Assert
    expect(authenticate(db, 'Anna Test', 'Testpasswort123')?.displayName).toBe('Anna Test');
  });
});
