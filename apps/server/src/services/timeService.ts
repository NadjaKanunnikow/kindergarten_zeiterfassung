import {
  absenceInputSchema,
  canEdit,
  canEditEntry,
  dateRange,
  dayInputFor,
  deadlineError,
  entryInputSchema,
  firstErrorMessage,
  formatDateGerman,
  validateAbsenceForDay,
  validateEntryForDay,
  type Actor,
  type EntryKind,
  type PersonData,
} from '@kita/core';
import type { Db } from '../db/connection';
import { badRequest, forbidden, notFound } from '../errors';
import { deleteAbsence, findAbsenceById, insertAbsences, type StoredAbsence } from '../repo/absences';
import { deleteEntry, findEntryById, insertEntry, updateEntry, type StoredEntry } from '../repo/entries';
import { loadPersonData } from '../repo/personData';
import { getDeadlineDay } from '../repo/settings';

/** Time context of a change: the date for the deadline and the timestamp for the history. */
export interface ChangeClock {
  today: string;
  now: string;
}

function assertWithinDeadline(db: Db, date: string, clock: ChangeClock): void {
  const message = deadlineError(date, clock.today, getDeadlineDay(db));
  if (message !== null) {
    throw badRequest(message);
  }
}

function parseEntryInput(rawInput: unknown) {
  const parsed = entryInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw badRequest(firstErrorMessage(parsed.error));
  }
  return parsed.data;
}

function assertCanEditEntry(actor: Actor, ownerUserId: number, kind: EntryKind): void {
  if (canEditEntry(actor, ownerUserId, kind)) {
    return;
  }
  if (kind === 'KIND_ANPASSUNG' && actor.id === ownerUserId) {
    throw forbidden('Die Zeit am Kind legt die Leitung fest. Bitte wende dich an die Leitung.');
  }
  throw forbidden('Du kannst nur deine eigenen Zeiten ändern.');
}

function loadEditableEntry(db: Db, actor: Actor, entryId: number): StoredEntry {
  const entry = findEntryById(db, entryId);
  if (entry === null) {
    throw notFound('Der Eintrag wurde nicht gefunden.');
  }
  assertCanEditEntry(actor, entry.userId, entry.kind);
  return entry;
}

function assertEntryFitsDay(db: Db, userId: number, entry: StoredEntry | (Omit<StoredEntry, 'id'> & { id?: number })): void {
  const data = loadPersonData(db, userId);
  const day = dayInputFor(data, entry.date);
  const otherEntries = day.entries.filter((other) => other.id !== entry.id);
  const errors = validateEntryForDay(entry, { ...day, entries: otherEntries });
  if (errors.length > 0) {
    throw badRequest(errors[0]);
  }
}

/**
 * Creates a time block after permission, validation and deadline check (F07, F08, F09, F15, F17).
 * The owner is the actor, except when the management adjusts the Zeit am Kind of someone else.
 */
export function createEntry(db: Db, actor: Actor, rawInput: unknown, clock: ChangeClock, ownerUserId: number = actor.id): StoredEntry {
  const input = parseEntryInput(rawInput);
  assertCanEditEntry(actor, ownerUserId, input.kind);
  assertWithinDeadline(db, input.date, clock);
  assertEntryFitsDay(db, ownerUserId, { ...input, userId: ownerUserId });
  return insertEntry(db, ownerUserId, input, actor.id, clock.now);
}

/** Changes a time block. Old and new date must both be within the deadline. */
export function changeEntry(db: Db, actor: Actor, entryId: number, rawInput: unknown, clock: ChangeClock): StoredEntry {
  const existing = loadEditableEntry(db, actor, entryId);
  const input = parseEntryInput(rawInput);
  assertCanEditEntry(actor, existing.userId, input.kind);
  assertWithinDeadline(db, existing.date, clock);
  assertWithinDeadline(db, input.date, clock);
  assertEntryFitsDay(db, existing.userId, { ...input, id: entryId, userId: existing.userId });
  return updateEntry(db, entryId, input, actor.id, clock.now);
}

/** Deletes a time block within the deadline. */
export function removeEntry(db: Db, actor: Actor, entryId: number, clock: ChangeClock): void {
  const existing = loadEditableEntry(db, actor, entryId);
  assertWithinDeadline(db, existing.date, clock);
  deleteEntry(db, entryId, actor.id, clock.now);
}

/**
 * Creates own whole-day absences for every workday in the range (F13).
 * Free days, holidays and closures in the range are skipped. Fails when no day is left or a day is blocked.
 */
export function createAbsences(db: Db, actor: Actor, rawInput: unknown, clock: ChangeClock): StoredAbsence[] {
  const parsed = absenceInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw badRequest(firstErrorMessage(parsed.error));
  }
  const input = parsed.data;
  const dates = dateRange(input.fromDate, input.toDate);
  if (dates.length > 366) {
    throw badRequest('Bitte höchstens ein Jahr auf einmal eintragen.');
  }
  for (const date of dates) {
    assertWithinDeadline(db, date, clock);
  }
  const data = loadPersonData(db, actor.id);
  const datesToSave = dates.length === 1 ? dates : dates.filter((date) => isRegularWorkday(data, date));
  for (const date of datesToSave) {
    const errors = validateAbsenceForDay(dayInputFor(data, date));
    if (errors.length > 0) {
      throw badRequest(errors[0]);
    }
  }
  if (datesToSave.length === 0) {
    throw badRequest(`Zwischen ${formatDateGerman(input.fromDate)} und ${formatDateGerman(input.toDate)} liegt kein Arbeitstag.`);
  }
  return insertAbsences(db, actor.id, datesToSave, input.type, 'BESTAETIGT', actor.id, clock.now);
}

/** Deletes an own absence within the deadline. */
export function removeAbsence(db: Db, actor: Actor, absenceId: number, clock: ChangeClock): void {
  const absence = findAbsenceById(db, absenceId);
  if (absence === null) {
    throw notFound('Die Abwesenheit wurde nicht gefunden.');
  }
  if (!canEdit(actor, absence.userId)) {
    throw forbidden('Du kannst nur deine eigenen Abwesenheiten löschen.');
  }
  assertWithinDeadline(db, absence.date, clock);
  deleteAbsence(db, absenceId, actor.id, clock.now);
}

/** A day in a range that needs an absence: a workday that is no holiday and no closure day. */
function isRegularWorkday(data: PersonData, date: string): boolean {
  return validateAbsenceForDay({ ...dayInputFor(data, date), absence: null, entries: [] }).length === 0;
}
