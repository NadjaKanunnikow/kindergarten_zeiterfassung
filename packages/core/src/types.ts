/** A time span within one day, in minutes since midnight. End is exclusive. */
export interface TimeSpan {
  startMin: number;
  endMin: number;
}

/** Kinds of time blocks a person enters. KIND_ANPASSUNG replaces the planned child time of that date (F07). */
export const ENTRY_KINDS = ['VERFUEGUNGSZEIT', 'UEBERSTUNDEN', 'FORTBILDUNG', 'KIND_ANPASSUNG'] as const;
export type EntryKind = (typeof ENTRY_KINDS)[number];

/** Whole-day absences a person enters. */
export const ABSENCE_TYPES = ['URLAUB', 'KRANK', 'ENTLASTUNG', 'FREIZEITAUSGLEICH'] as const;
export type AbsenceType = (typeof ABSENCE_TYPES)[number];

export const ABSENCE_STATUSES = ['OFFEN', 'BESTAETIGT'] as const;
export type AbsenceStatus = (typeof ABSENCE_STATUSES)[number];

/** Every reason why a day counts without planned child time. Holidays and closures are added automatically. */
export type DayAbsenceType = AbsenceType | 'FEIERTAG' | 'BETRIEBSFERIEN';

export const ROLES = ['ADMIN', 'TEAMLEITUNG', 'MITARBEITER'] as const;
export type Role = (typeof ROLES)[number];

/** Planned child time of one weekday in a work model. */
export interface PlanBlock extends TimeSpan {
  /** 1 = Monday ... 7 = Sunday. */
  weekday: number;
}

/** Work model of a person. A new model starts at validFrom so that old months stay unchanged. */
export interface WorkModel {
  id?: number;
  validFrom: string;
  vzMinutesPerWeek: number;
  vacationDaysPerYear: number;
  blocks: PlanBlock[];
}

/** A time block a person entered. */
export interface Entry extends TimeSpan {
  id?: number;
  date: string;
  kind: EntryKind;
  category?: string | null;
  note?: string | null;
}

/** A whole-day absence a person entered. */
export interface Absence {
  id?: number;
  date: string;
  type: AbsenceType;
  status: AbsenceStatus;
}

/** Company closure for everybody (Betriebsferien, F11). Both dates inclusive. */
export interface Closure {
  id?: number;
  startDate: string;
  endDate: string;
  label: string;
}

/** Everything the calculation needs about one person. */
export interface PersonData {
  models: WorkModel[];
  entries: Entry[];
  absences: Absence[];
  closures: Closure[];
}

/** The user that performs an action. */
export interface Actor {
  id: number;
  role: Role;
  /** The team of the user, or null without a team. */
  teamId: number | null;
}

/** The person whose times are read. Only id and team matter for the permission check. */
export interface ReadTarget {
  id: number;
  teamId: number | null;
}
