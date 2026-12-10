import { dailyTargetMinutes, findModelForDate, isWorkday, planBlocksForWeekday } from './dailyTarget';
import { halfDayName, holidayName } from './holidays';
import { applyPauseRule } from './pause';
import { dateRange, isoWeekday } from './time';
import type { Absence, Closure, DayAbsenceType, Entry, EntryKind, PersonData, TimeSpan, WorkModel } from './types';

/** "KIND" is planned child time from the work model. All other kinds come from entries. */
export type DayBlockKind = 'KIND' | EntryKind;

/** One block that counts on a day. */
export interface DayBlock extends TimeSpan {
  kind: DayBlockKind;
  /** True when the block comes from the work model and was not entered. */
  planned: boolean;
  entryId?: number;
  category?: string | null;
  note?: string | null;
}

/** Calculated result of one day. All values in minutes. */
export interface DayResult {
  date: string;
  weekday: number;
  isWorkday: boolean;
  holidayName: string | null;
  /** Name of a half working day (24.12., 31.12.), or null. Its target is half the daily target. */
  halfDayName: string | null;
  /** Reason why the day counts with the daily target, or null for a normal day. */
  absence: DayAbsenceType | null;
  /** An absence that still waits for confirmation (F23). It does not count yet. */
  pendingAbsence: Absence | null;
  /** Blocks that count on this day. Empty for absence days. */
  blocks: DayBlock[];
  /** Entered blocks that do not count, because the day became an absence day later (e.g. a new closure). */
  ignoredBlocks: DayBlock[];
  grossMinutes: number;
  /** Deducted break ("Pause" line). */
  pauseMinutes: number;
  targetMinutes: number;
  actualMinutes: number;
  balanceMinutes: number;
}

/** Everything that is needed to calculate one day. */
export interface DayInput {
  date: string;
  model: WorkModel | null;
  entries: readonly Entry[];
  absence: Absence | null;
  closures: readonly Closure[];
}

/** Returns the closure that covers the date, or null. */
export function findClosure(closures: readonly Closure[], isoDate: string): Closure | null {
  return closures.find((closure) => closure.startDate <= isoDate && isoDate <= closure.endDate) ?? null;
}

/**
 * Resolves why a day counts as absence. Only workdays can be absence days.
 * Order: holiday, then closure, then a confirmed personal absence.
 */
export function resolveDayAbsence(input: DayInput): DayAbsenceType | null {
  if (!isWorkday(input.model, isoWeekday(input.date))) {
    return null;
  }
  if (holidayName(input.date) !== null) {
    return 'FEIERTAG';
  }
  if (findClosure(input.closures, input.date) !== null) {
    return 'BETRIEBSFERIEN';
  }
  if (input.absence !== null && input.absence.status === 'BESTAETIGT') {
    return input.absence.type;
  }
  return null;
}

/**
 * Child-time blocks of the day: entered adjustments replace the plan (F07).
 * A training day (Fortbildung) has no planned child time.
 */
export function childBlocksOfDay(input: DayInput): DayBlock[] {
  const adjustments = input.entries.filter((entry) => entry.kind === 'KIND_ANPASSUNG');
  if (adjustments.length > 0) {
    return adjustments.map(toDayBlock);
  }
  const hasTraining = input.entries.some((entry) => entry.kind === 'FORTBILDUNG');
  if (hasTraining || input.model === null) {
    return [];
  }
  return planBlocksForWeekday(input.model, isoWeekday(input.date)).map((block) => ({
    kind: 'KIND' as const,
    planned: true,
    startMin: block.startMin,
    endMin: block.endMin,
  }));
}

/** Calculates target, actual time and balance of one day. */
export function computeDay(input: DayInput): DayResult {
  const weekday = isoWeekday(input.date);
  const workday = isWorkday(input.model, weekday);
  const halfDay = halfDayName(input.date);
  const fullTargetMinutes = workday && input.model !== null ? dailyTargetMinutes(input.model) : 0;
  const targetMinutes = halfDay !== null ? Math.floor(fullTargetMinutes / 2) : fullTargetMinutes;
  const absence = resolveDayAbsence(input);
  const pendingAbsence = input.absence !== null && input.absence.status === 'OFFEN' ? input.absence : null;
  const baseResult = {
    date: input.date,
    weekday,
    isWorkday: workday,
    holidayName: holidayName(input.date),
    halfDayName: halfDay,
    absence,
    pendingAbsence,
    targetMinutes,
  };

  if (absence !== null) {
    const actualMinutes = absence === 'FREIZEITAUSGLEICH' ? 0 : targetMinutes;
    return {
      ...baseResult,
      blocks: [],
      ignoredBlocks: input.entries.map(toDayBlock),
      grossMinutes: 0,
      pauseMinutes: 0,
      actualMinutes,
      balanceMinutes: actualMinutes - targetMinutes,
    };
  }

  const enteredBlocks = input.entries.filter((entry) => entry.kind !== 'KIND_ANPASSUNG').map(toDayBlock);
  const blocks = [...childBlocksOfDay(input), ...enteredBlocks].sort((first, second) => first.startMin - second.startMin);
  const pause = applyPauseRule(blocks);
  return {
    ...baseResult,
    blocks,
    ignoredBlocks: [],
    grossMinutes: pause.grossMinutes,
    pauseMinutes: pause.deductionMinutes,
    actualMinutes: pause.netMinutes,
    balanceMinutes: pause.netMinutes - targetMinutes,
  };
}

/** Calculates every day from startDate to endDate (inclusive) for one person. */
export function computeDays(data: PersonData, startDate: string, endDate: string): DayResult[] {
  const entriesByDate = groupByDate(data.entries.filter((entry) => entry.date >= startDate && entry.date <= endDate));
  const absenceByDate = new Map(data.absences.map((absence) => [absence.date, absence]));
  return dateRange(startDate, endDate).map((date) =>
    computeDay({
      date,
      model: findModelForDate(data.models, date),
      entries: entriesByDate.get(date) ?? [],
      absence: absenceByDate.get(date) ?? null,
      closures: data.closures,
    }),
  );
}

/** Builds the day input for a single date from the full person data. */
export function dayInputFor(data: PersonData, date: string): DayInput {
  return {
    date,
    model: findModelForDate(data.models, date),
    entries: data.entries.filter((entry) => entry.date === date),
    absence: data.absences.find((absence) => absence.date === date) ?? null,
    closures: data.closures,
  };
}

function toDayBlock(entry: Entry): DayBlock {
  return {
    kind: entry.kind,
    planned: false,
    startMin: entry.startMin,
    endMin: entry.endMin,
    entryId: entry.id,
    category: entry.category ?? null,
    note: entry.note ?? null,
  };
}

function groupByDate(entries: readonly Entry[]): Map<string, Entry[]> {
  const entriesByDate = new Map<string, Entry[]>();
  for (const entry of entries) {
    const list = entriesByDate.get(entry.date) ?? [];
    list.push(entry);
    entriesByDate.set(entry.date, list);
  }
  return entriesByDate;
}
