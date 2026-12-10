import type { Role, WorkModelInput } from '@kita/core';
import { hashPassword } from '../auth';
import { insertUser, nameExists } from '../repo/users';
import { saveWorkModel } from '../repo/workModels';
import type { Db } from './connection';

/** Demo password of all seed accounts. Only for the demo, change it after the first login. */
export const DEMO_PASSWORD = 'Sonnenschein2026';

const MONDAY_TO_FRIDAY = [1, 2, 3, 4, 5];

function hours(value: number): number {
  return value * 60;
}

interface SeedPerson {
  displayName: string;
  role: Role;
  jobTitle: string;
  model: WorkModelInput;
}

/** Invented demo people (no real data). */
export function seedPeople(validFrom: string): SeedPerson[] {
  return [
    {
      displayName: 'Frau Leitung',
      role: 'ADMIN',
      jobTitle: 'Kita-Leitung',
      model: { validFrom, vzMinutesPerWeek: hours(10), vacationDaysPerYear: 30, blocks: MONDAY_TO_FRIDAY.map((weekday) => ({ weekday, startMin: hours(8), endMin: hours(13) })) },
    },
    {
      displayName: 'Tina Team',
      role: 'TEAMLEITUNG',
      jobTitle: 'Gruppenleitung',
      model: { validFrom, vzMinutesPerWeek: hours(3), vacationDaysPerYear: 30, blocks: MONDAY_TO_FRIDAY.map((weekday) => ({ weekday, startMin: hours(8), endMin: hours(14) })) },
    },
    {
      displayName: 'Anna Test',
      role: 'MITARBEITER',
      jobTitle: 'Zweitkraft',
      model: { validFrom, vzMinutesPerWeek: 120, vacationDaysPerYear: 30, blocks: MONDAY_TO_FRIDAY.map((weekday) => ({ weekday, startMin: hours(8), endMin: hours(13) })) },
    },
    {
      displayName: 'Ben Beispiel',
      role: 'MITARBEITER',
      jobTitle: 'Gruppenleitung',
      model: {
        validFrom,
        vzMinutesPerWeek: 240,
        vacationDaysPerYear: 30,
        blocks: [
          { weekday: 1, startMin: hours(8), endMin: hours(17) },
          { weekday: 2, startMin: hours(14), endMin: hours(17) },
          { weekday: 3, startMin: hours(8), endMin: hours(17) },
          { weekday: 4, startMin: hours(14), endMin: hours(17) },
        ],
      },
    },
  ];
}

/** Creates the demo accounts with work models. People whose name exists are skipped. Returns the created names. */
export function seedDatabase(db: Db, validFrom: string, password = DEMO_PASSWORD): string[] {
  const passwordHash = hashPassword(password);
  const created: string[] = [];
  const seed = db.transaction(() => {
    for (const person of seedPeople(validFrom)) {
      if (nameExists(db, person.displayName)) {
        continue;
      }
      const userId = insertUser(db, { passwordHash, displayName: person.displayName, role: person.role, jobTitle: person.jobTitle });
      saveWorkModel(db, userId, person.model);
      created.push(person.displayName);
    }
  });
  seed();
  return created;
}
