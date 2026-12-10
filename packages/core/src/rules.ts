import { z } from 'zod';
import { childBlocksOfDay, computeDay, findClosure, type DayInput } from './day';
import { isWorkday } from './dailyTarget';
import { holidayName } from './holidays';
import { ABSENCE_LABELS, OTHER_CATEGORY, OVERTIME_CATEGORIES, VZ_CATEGORIES } from './labels';
import { addMonths, daysInMonth, formatDateGerman, formatDuration, formatTime, isIsoDate, isoWeekday, makeIsoDate, splitIsoDate } from './time';
import { ABSENCE_TYPES, ENTRY_KINDS, ROLES, type Actor, type Entry, type ReadTarget, type TimeSpan } from './types';

/** Default deadline: entries of month M can be changed up to day 10 of month M+1. */
export const DEFAULT_DEADLINE_DAY = 10;

/** Highest working time of one day after the break, in minutes (ArbZG § 3). */
export const MAX_DAILY_WORK_MINUTES = 10 * 60;

/** Default retention: data older than 24 months is deleted (F06). */
export const DEFAULT_RETENTION_MONTHS = 24;

// ---------- Permissions (F05) ----------

/** True when the actor may read the times of the target. A team lead reads only people of the own team. */
export function canRead(actor: Actor, target: ReadTarget): boolean {
  if (actor.role === 'ADMIN' || actor.id === target.id) {
    return true;
  }
  return actor.role === 'TEAMLEITUNG' && actor.teamId !== null && actor.teamId === target.teamId;
}

/** True when the actor may create, change or delete times of the owner. Nobody edits times of others (Q7). */
export function canEdit(actor: Actor, ownerUserId: number): boolean {
  return actor.id === ownerUserId;
}

/** True when the actor may create, change or delete an entry of this kind for the owner. Only the management adjusts Zeit am Kind (F07). */
export function canEditEntry(actor: Actor, ownerUserId: number, kind: Entry['kind']): boolean {
  if (kind === 'KIND_ANPASSUNG') {
    return actor.role === 'ADMIN';
  }
  return canEdit(actor, ownerUserId);
}

/** True when the actor may manage users, work models, closures, settings and backups. */
export function canManage(actor: Actor): boolean {
  return actor.role === 'ADMIN';
}

/** True when the actor may see team overviews. A team lead sees only the own team in them. */
export function canSeeTeam(actor: Actor): boolean {
  return actor.role === 'ADMIN' || actor.role === 'TEAMLEITUNG';
}

// ---------- Deadline (F17, F18) ----------

/** Last date on which entries of the date's month can still be changed, or null for "no limit" (deadline day 0). */
export function lastChangeDate(entryDate: string, deadlineDay: number): string | null {
  if (deadlineDay <= 0) {
    return null;
  }
  const { year, month } = splitIsoDate(addMonths(entryDate.slice(0, 8) + '01', 1));
  return makeIsoDate(year, month, Math.min(deadlineDay, daysInMonth(year, month)));
}

/** True when entries for entryDate may still be created or changed today. */
export function isWithinDeadline(entryDate: string, today: string, deadlineDay: number): boolean {
  const lastDate = lastChangeDate(entryDate, deadlineDay);
  return lastDate === null || today <= lastDate;
}

/** German message when the deadline has passed, or null when the change is allowed. */
export function deadlineError(entryDate: string, today: string, deadlineDay: number): string | null {
  if (isWithinDeadline(entryDate, today, deadlineDay)) {
    return null;
  }
  const lastDate = lastChangeDate(entryDate, deadlineDay) as string;
  return `Die Frist für Nachträge ist abgelaufen. Zeiten für ${formatDateGerman(entryDate)} konnten nur bis zum ${formatDateGerman(lastDate)} geändert werden. Bitte wende dich an die Leitung.`;
}

// ---------- Retention (F06) ----------

/** Data with a date before this cutoff is deleted. Example: today 2026-12-01 → cutoff 2024-12-01. */
export function retentionCutoff(today: string, retentionMonths: number): string {
  return addMonths(today, -retentionMonths);
}

/** True when data of this date must be deleted. */
export function isExpired(isoDate: string, today: string, retentionMonths: number): boolean {
  return isoDate < retentionCutoff(today, retentionMonths);
}

// ---------- Input schemas (shared by client and server) ----------

const isoDateSchema = z.string().refine(isIsoDate, 'Bitte ein gültiges Datum wählen.');
const minuteSchema = z.number({ error: 'Bitte eine Uhrzeit eingeben.' }).int().min(0).max(24 * 60);

/** Input of a time block a person enters (F08, F09, F15, F07). */
export const entryInputSchema = z
  .object({
    date: isoDateSchema,
    kind: z.enum(ENTRY_KINDS, { error: 'Bitte eine Art wählen.' }),
    startMin: minuteSchema,
    endMin: minuteSchema,
    category: z.string().trim().nullish(),
    note: z.string().trim().max(500, 'Der Text ist zu lang (höchstens 500 Zeichen).').nullish(),
  })
  .superRefine((input, context) => {
    if (input.endMin <= input.startMin) {
      context.addIssue({ code: 'custom', path: ['endMin'], message: '„Bis“ muss nach „Von“ liegen.' });
    }
    const allowedCategories = categoriesForKind(input.kind);
    if (allowedCategories.length > 0 && !allowedCategories.includes(input.category ?? '')) {
      context.addIssue({ code: 'custom', path: ['category'], message: 'Bitte einen Grund aus der Liste wählen.' });
    }
    if (input.category === OTHER_CATEGORY && !input.note) {
      context.addIssue({ code: 'custom', path: ['note'], message: 'Bei „Sonstiges“ bitte kurz beschreiben, was du gemacht hast.' });
    }
  });
export type EntryInput = z.infer<typeof entryInputSchema>;

/** Input of a whole-day absence for a date range (F13). */
export const absenceInputSchema = z
  .object({
    fromDate: isoDateSchema,
    toDate: isoDateSchema,
    type: z.enum(ABSENCE_TYPES, { error: 'Bitte eine Art wählen.' }),
  })
  .refine((input) => input.toDate >= input.fromDate, { path: ['toDate'], message: '„Bis“ darf nicht vor „Von“ liegen.' });
export type AbsenceInput = z.infer<typeof absenceInputSchema>;

const planBlockSchema = z
  .object({ weekday: z.number().int().min(1).max(7), startMin: minuteSchema, endMin: minuteSchema })
  .refine((block) => block.endMin > block.startMin, { message: '„Bis“ muss nach „Von“ liegen.' });

/** Input of a work model (F04, F07). */
export const workModelInputSchema = z
  .object({
    validFrom: isoDateSchema,
    vzMinutesPerWeek: z.number().int().min(0, 'Verfügungszeit darf nicht negativ sein.').max(40 * 60),
    vacationDaysPerYear: z.number().int().min(0).max(60),
    blocks: z.array(planBlockSchema).min(1, 'Bitte mindestens einen Arbeitstag mit Zeit am Kind eintragen.'),
  })
  .superRefine((input, context) => {
    for (const weekday of [1, 2, 3, 4, 5, 6, 7]) {
      const blocksOfDay = input.blocks.filter((block) => block.weekday === weekday);
      if (findOverlap(blocksOfDay) !== null) {
        context.addIssue({ code: 'custom', path: ['blocks'], message: 'Die Zeiten an einem Tag dürfen sich nicht überschneiden.' });
        return;
      }
    }
  });
export type WorkModelInput = z.infer<typeof workModelInputSchema>;

/** Name of a person. It is also the login name, so spaces are tidied up. */
const displayNameSchema = z
  .string()
  .trim()
  .min(2, 'Bitte den Namen eingeben.')
  .max(80, 'Der Name ist zu lang (höchstens 80 Zeichen).')
  .transform((name) => name.replace(/\s+/g, ' '));

/** Input when the management creates a user (F04). The name is also the login name. */
export const userCreateSchema = z.object({
  displayName: displayNameSchema,
  role: z.enum(ROLES),
  jobTitle: z.string().trim().max(80).nullish(),
  teamId: z.number().int().positive().nullish(),
  password: z.string().min(8, 'Das Passwort muss mindestens 8 Zeichen haben.').max(200),
});
export type UserCreateInput = z.infer<typeof userCreateSchema>;

/** Input when the management changes a user. A password is only set when given. */
export const userUpdateSchema = z.object({
  displayName: displayNameSchema,
  role: z.enum(ROLES),
  jobTitle: z.string().trim().max(80).nullish(),
  teamId: z.number().int().positive().nullish(),
  active: z.boolean(),
  password: z.string().min(8, 'Das Passwort muss mindestens 8 Zeichen haben.').max(200).nullish(),
});
export type UserUpdateInput = z.infer<typeof userUpdateSchema>;

/** Input when the management creates or renames a team. */
export const teamInputSchema = z.object({
  name: z.string().trim().min(1, 'Bitte einen Namen für das Team eingeben.').max(80, 'Der Name darf höchstens 80 Zeichen haben.'),
});
export type TeamInput = z.infer<typeof teamInputSchema>;

/** Input of a company closure (F11). */
export const closureInputSchema = z
  .object({ startDate: isoDateSchema, endDate: isoDateSchema, label: z.string().trim().min(1, 'Bitte eine Bezeichnung eingeben.').max(80) })
  .refine((input) => input.endDate >= input.startDate, { path: ['endDate'], message: '„Bis“ darf nicht vor „Von“ liegen.' });
export type ClosureInput = z.infer<typeof closureInputSchema>;

/** Settings the management can change (F18). Deadline 0 = no limit. */
export const settingsInputSchema = z.object({
  deadlineDay: z.number().int().min(0, 'Bitte 0 bis 28 eingeben.').max(28, 'Bitte 0 bis 28 eingeben.'),
});
export type SettingsInput = z.infer<typeof settingsInputSchema>;

/** Returns the first German error message of a failed zod parse. */
export function firstErrorMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Die Eingabe ist ungültig.';
}

/** Allowed dropdown values of an entry kind. Empty when the kind has no dropdown. */
export function categoriesForKind(kind: Entry['kind']): readonly string[] {
  if (kind === 'VERFUEGUNGSZEIT') {
    return VZ_CATEGORIES;
  }
  if (kind === 'UEBERSTUNDEN') {
    return OVERTIME_CATEGORIES;
  }
  return [];
}

// ---------- Day validation ----------

/** Returns the first pair of overlapping spans, or null. Touching spans (13:00 end, 13:00 start) are fine. */
export function findOverlap<T extends TimeSpan>(spans: readonly T[]): [T, T] | null {
  const sortedSpans = [...spans].sort((first, second) => first.startMin - second.startMin);
  for (let index = 1; index < sortedSpans.length; index++) {
    if (sortedSpans[index].startMin < sortedSpans[index - 1].endMin) {
      return [sortedSpans[index - 1], sortedSpans[index]];
    }
  }
  return null;
}

/** German label of a reason why no times can be entered on the day, or null when times are allowed. */
export function blockingAbsenceLabel(day: DayInput): string | null {
  if (isWorkday(day.model, isoWeekday(day.date))) {
    if (holidayName(day.date) !== null) {
      return `Feiertag (${holidayName(day.date)})`;
    }
    if (findClosure(day.closures, day.date) !== null) {
      return ABSENCE_LABELS.BETRIEBSFERIEN;
    }
  }
  if (day.absence !== null) {
    return ABSENCE_LABELS[day.absence.type];
  }
  return null;
}

/**
 * Checks a new or changed entry against the other entries and the absences of its day.
 * day.entries must not contain the entry itself. Returns German error messages.
 */
export function validateEntryForDay(entry: Entry, day: DayInput): string[] {
  const blockingLabel = blockingAbsenceLabel(day);
  if (blockingLabel !== null) {
    return [`An diesem Tag ist bereits „${blockingLabel}“ eingetragen. Zusätzliche Zeiten sind nicht möglich.`];
  }
  const conflicting = otherSpansOfDay(entry, day).find((span) => entry.startMin < span.endMin && span.startMin < entry.endMin);
  if (conflicting) {
    return [`Die Zeit überschneidet sich mit ${formatTime(conflicting.startMin)}–${formatTime(conflicting.endMin)} Uhr.`];
  }
  const actualMinutes = computeDay({ ...day, entries: [...day.entries, entry] }).actualMinutes;
  if (actualMinutes > MAX_DAILY_WORK_MINUTES) {
    return [
      `Am ${formatDateGerman(day.date)} wären es ${formatDuration(actualMinutes)} Arbeitszeit. Erlaubt sind höchstens 10 Std. am Tag (Arbeitszeitgesetz).`,
    ];
  }
  return [];
}

/** All spans of the day except the entry itself, as they would count after saving the entry. */
function otherSpansOfDay(entry: Entry, day: DayInput): TimeSpan[] {
  const childSpans = childBlocksOfDay({ ...day, entries: [...day.entries, entry] }).filter((block) => block.planned);
  const adjustmentSpans = day.entries.filter((other) => other.kind === 'KIND_ANPASSUNG');
  const enteredSpans = day.entries.filter((other) => other.kind !== 'KIND_ANPASSUNG');
  return [...childSpans, ...adjustmentSpans, ...enteredSpans];
}

/** Checks whether a whole-day absence can be entered on the day. Returns German error messages. */
export function validateAbsenceForDay(day: DayInput): string[] {
  const dateText = formatDateGerman(day.date);
  if (!isWorkday(day.model, isoWeekday(day.date))) {
    return [`${dateText} ist laut Arbeitszeitmodell kein Arbeitstag.`];
  }
  const holiday = holidayName(day.date);
  if (holiday !== null) {
    return [`${dateText} ist ein Feiertag (${holiday}). Er wird automatisch gezählt.`];
  }
  if (findClosure(day.closures, day.date) !== null) {
    return [`${dateText} liegt in den Betriebsferien. Sie werden automatisch gezählt.`];
  }
  if (day.absence !== null) {
    return [`Für ${dateText} ist schon „${ABSENCE_LABELS[day.absence.type]}“ eingetragen.`];
  }
  if (day.entries.length > 0) {
    return [`Für ${dateText} sind schon Zeiten eingetragen. Bitte lösche sie zuerst.`];
  }
  return [];
}
