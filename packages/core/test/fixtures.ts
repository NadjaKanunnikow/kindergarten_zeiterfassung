import type { Absence, Closure, Entry, PersonData, WorkModel } from '../src/types';

/** Builds minutes since midnight from hours and minutes. */
export function at(hours: number, minutes = 0): number {
  return hours * 60 + minutes;
}

/** Anna Test: Mo–Fr 8:00–13:00 child time, 2:00 VZ per week, 30 vacation days. */
export function annaModel(validFrom = '2025-01-01'): WorkModel {
  return {
    validFrom,
    vzMinutesPerWeek: 120,
    vacationDaysPerYear: 30,
    blocks: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, startMin: at(8), endMin: at(13) })),
  };
}

/** Ben Beispiel: Mo 8–17, Di 14–17, Mi 8–17, Do 14–17, 4:00 VZ per week. */
export function benModel(validFrom = '2025-01-01'): WorkModel {
  return {
    validFrom,
    vzMinutesPerWeek: 240,
    vacationDaysPerYear: 30,
    blocks: [
      { weekday: 1, startMin: at(8), endMin: at(17) },
      { weekday: 2, startMin: at(14), endMin: at(17) },
      { weekday: 3, startMin: at(8), endMin: at(17) },
      { weekday: 4, startMin: at(14), endMin: at(17) },
    ],
  };
}

/** Person data with defaults for every list. */
export function person(model: WorkModel, parts: { entries?: Entry[]; absences?: Absence[]; closures?: Closure[] } = {}): PersonData {
  return { models: [model], entries: parts.entries ?? [], absences: parts.absences ?? [], closures: parts.closures ?? [] };
}

/** Builds a Verfügungszeit entry. */
export function vz(date: string, startMin: number, endMin: number, category = 'Einkauf'): Entry {
  return { date, kind: 'VERFUEGUNGSZEIT', startMin, endMin, category, note: null };
}

/** Builds an Überstunden entry. */
export function overtime(date: string, startMin: number, endMin: number, category = 'Vertretung'): Entry {
  return { date, kind: 'UEBERSTUNDEN', startMin, endMin, category, note: null };
}

/** Builds a confirmed absence. */
export function absence(date: string, type: Absence['type'], status: Absence['status'] = 'BESTAETIGT'): Absence {
  return { date, type, status };
}

/** A week without holidays: Monday 2026-11-16 to Sunday 2026-11-22. */
export const WEEK = {
  monday: '2026-11-16',
  tuesday: '2026-11-17',
  wednesday: '2026-11-18',
  thursday: '2026-11-19',
  friday: '2026-11-20',
  sunday: '2026-11-22',
};
