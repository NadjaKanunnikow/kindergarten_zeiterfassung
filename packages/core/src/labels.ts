import type { DayAbsenceType, Role } from './types';
import type { DayBlockKind } from './day';

/** Dropdown values for Verfügungszeit (F08). */
export const VZ_CATEGORIES = ['Dienstbesprechung', 'Einkauf', 'Protokoll', 'Vorbereitung Angebot', 'Mappe/Portfolio', 'Sonstiges'] as const;

/** Dropdown values for Überstunden (F09). */
export const OVERTIME_CATEGORIES = ['Vertretung', 'Länger geblieben', 'Elterngespräch', 'Sonstiges'] as const;

/** Category that requires a free text. */
export const OTHER_CATEGORY = 'Sonstiges';

/** German labels of the block kinds. */
export const BLOCK_KIND_LABELS: Record<DayBlockKind, string> = {
  KIND: 'Zeit am Kind',
  KIND_ANPASSUNG: 'Zeit am Kind (angepasst)',
  VERFUEGUNGSZEIT: 'Verfügungszeit',
  UEBERSTUNDEN: 'Überstunden',
  FORTBILDUNG: 'Fortbildung',
};

/** German labels of all absence types. */
export const ABSENCE_LABELS: Record<DayAbsenceType, string> = {
  URLAUB: 'Urlaub',
  KRANK: 'Krankheit',
  ENTLASTUNG: 'Entlastungstag',
  FREIZEITAUSGLEICH: 'Freizeitausgleich',
  FEIERTAG: 'Feiertag',
  BETRIEBSFERIEN: 'Betriebsferien',
};

/** German labels of the roles. */
export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Leitung',
  TEAMLEITUNG: 'Teamleitung',
  MITARBEITER: 'Mitarbeiter/in',
};
