import { describe, expect, it } from 'vitest';
import type { Db } from '../src/db/connection';
import { insertClosure } from '../src/repo/closures';
import { createTeam } from '../src/services/teamService';
import { createAbsences, createEntry } from '../src/services/timeService';
import { addWorkModel, createUser } from '../src/services/userService';
import {
  assertCanRead,
  buildBalanceOverview,
  buildHiddenEntries,
  buildStaffPlan,
  buildTeamAbsences,
  listReadableUsers,
} from '../src/services/viewService';
import { actorOf, at, createSeededDb } from './helpers';

function createMoonTeamWithClara(db: Db): number {
  const moonTeam = createTeam(db, { name: 'Mondgruppe' });
  const clara = createUser(db, { displayName: 'Clara Probe', role: 'MITARBEITER', teamId: moonTeam.id, password: 'Startpasswort1' });
  return clara.id;
}

describe('viewService read permissions (F05)', () => {
  it('T18 (Server): Teamleitung liest das eigene Team, aber nicht ein anderes Team', () => {
    // Arrange
    const db = createSeededDb();
    const teamLead = actorOf(db, 'Tina Team');
    const ben = actorOf(db, 'Ben Beispiel');
    const claraId = createMoonTeamWithClara(db);

    // Act & Assert
    expect(() => assertCanRead(db, teamLead, ben.id)).not.toThrow();
    expect(() => assertCanRead(db, teamLead, claraId)).toThrow('keine Berechtigung');
  });

  it('T18 (Server): Anna liest Ben nicht, obwohl beide im selben Team sind', () => {
    // Arrange
    const db = createSeededDb();
    const anna = actorOf(db, 'Anna Test');
    const ben = actorOf(db, 'Ben Beispiel');

    // Act & Assert
    expect(() => assertCanRead(db, anna, ben.id)).toThrow('keine Berechtigung');
  });

  it('answers "not found" for an unknown person', () => {
    // Arrange
    const db = createSeededDb();

    // Act & Assert
    expect(() => assertCanRead(db, actorOf(db, 'Frau Leitung'), 999)).toThrow('nicht gefunden');
  });

  it('lists only the own team for a team lead and everybody for the management', () => {
    // Arrange
    const db = createSeededDb();
    createMoonTeamWithClara(db);

    // Act
    const forTeamLead = listReadableUsers(db, actorOf(db, 'Tina Team')).map((user) => user.displayName);
    const forManagement = listReadableUsers(db, actorOf(db, 'Frau Leitung')).map((user) => user.displayName);

    // Assert
    expect(forTeamLead).toEqual(['Anna Test', 'Ben Beispiel', 'Tina Team']);
    expect(forManagement).toEqual(['Anna Test', 'Ben Beispiel', 'Clara Probe', 'Frau Leitung', 'Tina Team']);
  });

  it('shows a team lead only absences, staff plan and balances of the own team', () => {
    // Arrange
    const db = createSeededDb();
    const claraId = createMoonTeamWithClara(db);
    const teamLead = actorOf(db, 'Tina Team');
    const clock = { today: '2026-11-18', now: '2026-11-18T10:00:00.000Z' };
    addWorkModel(db, claraId, {
      validFrom: '2026-01-01',
      vzMinutesPerWeek: 120,
      vacationDaysPerYear: 30,
      blocks: [{ weekday: 1, startMin: at(8), endMin: at(13) }],
    });
    createAbsences(db, actorOf(db, 'Anna Test'), { fromDate: '2026-11-16', toDate: '2026-11-16', type: 'URLAUB' }, clock);
    createAbsences(db, { id: claraId, role: 'MITARBEITER', teamId: null }, { fromDate: '2026-11-16', toDate: '2026-11-16', type: 'KRANK' }, clock);

    // Act
    const absences = buildTeamAbsences(db, teamLead, '2026-11-16', '2026-11-22', clock.today);
    const plan = buildStaffPlan(db, teamLead, '2026-11-16', clock.today);
    const balances = buildBalanceOverview(db, teamLead, clock.today);

    // Assert
    expect(absences.map((absence) => absence.displayName)).toEqual(['Anna Test']);
    expect(plan.map((line) => line.displayName)).not.toContain('Clara Probe');
    expect(balances.map((line) => line.user.displayName)).not.toContain('Clara Probe');
  });
});

describe('viewService', () => {
  it('lists the entries that a new closure hides', () => {
    // Arrange
    const db = createSeededDb();
    const anna = actorOf(db, 'Anna Test');
    const clock = { today: '2026-11-18', now: '2026-11-18T10:00:00.000Z' };
    createEntry(db, anna, { date: '2026-11-16', kind: 'VERFUEGUNGSZEIT', startMin: at(15), endMin: at(16), category: 'Einkauf' }, clock);
    insertClosure(db, { startDate: '2026-11-16', endDate: '2026-11-20', label: 'Betriebsferien' });

    // Act
    const hidden = buildHiddenEntries(db, '2026-11-16', '2026-11-20');

    // Assert
    expect(hidden).toEqual([{ userId: anna.id, displayName: 'Anna Test', date: '2026-11-16', entryCount: 1 }]);
  });
});
