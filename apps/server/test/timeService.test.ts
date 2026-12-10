import { describe, expect, it } from 'vitest';
import { listAbsences } from '../src/repo/absences';
import { listEntries } from '../src/repo/entries';
import { listHistory } from '../src/repo/history';
import { setDeadlineDay } from '../src/repo/settings';
import { changeEntry, createAbsences, createEntry, removeEntry } from '../src/services/timeService';
import { buildWeekView } from '../src/services/viewService';
import { actorOf, at, createSeededDb } from './helpers';

const clock = { today: '2026-11-18', now: '2026-11-18T10:00:00.000Z' };
const monday = '2026-11-16';

describe('timeService', () => {
  it('T6: VZ ohne Dropdown oder mit Bis vor Von → Fehler, nichts gespeichert', () => {
    // Arrange
    const db = createSeededDb();
    const anna = actorOf(db, 'Anna Test');

    // Act & Assert
    expect(() => createEntry(db, anna, { date: monday, kind: 'VERFUEGUNGSZEIT', startMin: at(15), endMin: at(16) }, clock)).toThrow(
      'Bitte einen Grund aus der Liste wählen.',
    );
    expect(() => createEntry(db, anna, { date: monday, kind: 'VERFUEGUNGSZEIT', startMin: at(17), endMin: at(16), category: 'Einkauf' }, clock)).toThrow(
      '„Bis“ muss nach „Von“ liegen.',
    );
    expect(listEntries(db, anna.id)).toHaveLength(0);
  });

  it('saves a valid Verfügungszeit and recalculates the week at once', () => {
    // Arrange
    const db = createSeededDb();
    const anna = actorOf(db, 'Anna Test');

    // Act
    createEntry(db, anna, { date: monday, kind: 'VERFUEGUNGSZEIT', startMin: at(15), endMin: at(17), category: 'Einkauf' }, clock);
    const view = buildWeekView(db, anna.id, monday, clock.today);

    // Assert
    expect(view.week.actualMinutes).toBe(27 * 60);
    expect(view.week.balanceMinutes).toBe(0);
  });

  it('rejects an overlap with the planned child time', () => {
    // Arrange
    const db = createSeededDb();
    const anna = actorOf(db, 'Anna Test');

    // Act & Assert
    expect(() => createEntry(db, anna, { date: monday, kind: 'UEBERSTUNDEN', startMin: at(12), endMin: at(14), category: 'Vertretung' }, clock)).toThrow(
      'überschneidet',
    );
  });

  it('T16 (Server): rejects a backfill after the deadline and allows it with deadline 0', () => {
    // Arrange
    const db = createSeededDb();
    const anna = actorOf(db, 'Anna Test');
    const lateClock = { today: '2026-11-11', now: '2026-11-11T08:00:00.000Z' };
    const input = { date: '2026-10-28', kind: 'VERFUEGUNGSZEIT', startMin: at(17), endMin: at(18), category: 'Protokoll' };

    // Act & Assert
    expect(() => createEntry(db, anna, input, lateClock)).toThrow('Frist');
    setDeadlineDay(db, 0);
    expect(createEntry(db, anna, input, lateClock).id).toBeGreaterThan(0);
  });

  it('T21: Änderung 15–16 → 15–16:30 speichert die alte Version mit Person und Zeitpunkt', () => {
    // Arrange
    const db = createSeededDb();
    const anna = actorOf(db, 'Anna Test');
    const created = createEntry(db, anna, { date: monday, kind: 'VERFUEGUNGSZEIT', startMin: at(15), endMin: at(16), category: 'Einkauf' }, clock);
    const changeClock = { today: clock.today, now: '2026-11-18T12:30:00.000Z' };

    // Act
    changeEntry(db, anna, created.id, { date: monday, kind: 'VERFUEGUNGSZEIT', startMin: at(15), endMin: at(16, 30), category: 'Einkauf' }, changeClock);
    const history = listHistory(db, 'entry', created.id);

    // Assert
    expect(history.map((record) => record.action)).toEqual(['CREATE', 'UPDATE']);
    expect(JSON.parse(history[1].oldJson!)).toMatchObject({ startMin: at(15), endMin: at(16) });
    expect(JSON.parse(history[1].newJson!)).toMatchObject({ endMin: at(16, 30) });
    expect(history[1].changedBy).toBe(anna.id);
    expect(history[1].changedAt).toBe('2026-11-18T12:30:00.000Z');
  });

  it('rejects a Zeit am Kind adjustment by the employee herself', () => {
    // Arrange
    const db = createSeededDb();
    const anna = actorOf(db, 'Anna Test');

    // Act & Assert
    expect(() => createEntry(db, anna, { date: monday, kind: 'KIND_ANPASSUNG', startMin: at(8), endMin: at(12) }, clock)).toThrow('Leitung');
    expect(listEntries(db, anna.id)).toHaveLength(0);
  });

  it('lets the management adjust the Zeit am Kind of an employee, but not enter other times for her', () => {
    // Arrange
    const db = createSeededDb();
    const anna = actorOf(db, 'Anna Test');
    const management = actorOf(db, 'Frau Leitung');

    // Act
    const adjustment = createEntry(db, management, { date: monday, kind: 'KIND_ANPASSUNG', startMin: at(8), endMin: at(12) }, clock, anna.id);
    const changed = changeEntry(db, management, adjustment.id, { date: monday, kind: 'KIND_ANPASSUNG', startMin: at(9), endMin: at(12) }, clock);

    // Assert
    expect(changed).toMatchObject({ userId: anna.id, startMin: at(9) });
    expect(buildWeekView(db, anna.id, monday, clock.today).week.days[0].actualMinutes).toBe(3 * 60);
    expect(listHistory(db, 'entry', adjustment.id)[0].changedBy).toBe(management.id);
    expect(() =>
      createEntry(db, management, { date: monday, kind: 'VERFUEGUNGSZEIT', startMin: at(15), endMin: at(16), category: 'Einkauf' }, clock, anna.id),
    ).toThrow('eigenen');
  });

  it('T18 (Server): Teamleitung darf Annas Eintrag nicht ändern oder löschen', () => {
    // Arrange
    const db = createSeededDb();
    const anna = actorOf(db, 'Anna Test');
    const teamLead = actorOf(db, 'Tina Team');
    const created = createEntry(db, anna, { date: monday, kind: 'VERFUEGUNGSZEIT', startMin: at(15), endMin: at(16), category: 'Einkauf' }, clock);

    // Act & Assert
    expect(() => changeEntry(db, teamLead, created.id, { date: monday, kind: 'VERFUEGUNGSZEIT', startMin: at(15), endMin: at(17), category: 'Einkauf' }, clock)).toThrow(
      'eigenen',
    );
    expect(() => removeEntry(db, teamLead, created.id, clock)).toThrow('eigenen');
    expect(listEntries(db, anna.id)).toHaveLength(1);
  });

  it('creates absences only on workdays of a range and rejects times on those days', () => {
    // Arrange
    const db = createSeededDb();
    const ben = actorOf(db, 'Ben Beispiel');

    // Act
    const created = createAbsences(db, ben, { fromDate: monday, toDate: '2026-11-22', type: 'URLAUB' }, clock);

    // Assert
    expect(created.map((absence) => absence.date)).toEqual(['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19']);
    expect(listAbsences(db, ben.id)).toHaveLength(4);
    expect(() => createEntry(db, ben, { date: monday, kind: 'VERFUEGUNGSZEIT', startMin: at(18), endMin: at(19), category: 'Einkauf' }, clock)).toThrow('Urlaub');
  });

  it('rejects an absence on a single free day', () => {
    // Arrange
    const db = createSeededDb();
    const ben = actorOf(db, 'Ben Beispiel');

    // Act & Assert
    expect(() => createAbsences(db, ben, { fromDate: '2026-11-20', toDate: '2026-11-20', type: 'KRANK' }, clock)).toThrow('kein Arbeitstag');
  });
});
