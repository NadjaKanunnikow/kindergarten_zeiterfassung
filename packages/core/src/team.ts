import { findModelForDate } from './dailyTarget';
import { computeDay, computeDays, dayInputFor, type DayBlock } from './day';
import { makeIsoDate } from './time';
import type { AbsenceStatus, DayAbsenceType, PersonData } from './types';

/** One person with the data the team views need. */
export interface TeamMember {
  userId: number;
  displayName: string;
  data: PersonData;
}

/** One absence line in the team overview (F14). */
export interface TeamAbsence {
  userId: number;
  displayName: string;
  date: string;
  type: DayAbsenceType;
  status: AbsenceStatus;
}

/** Personal absences of all members between two dates (inclusive), sorted by date and name. */
export function teamAbsences(members: readonly TeamMember[], fromDate: string, toDate: string): TeamAbsence[] {
  const absences: TeamAbsence[] = [];
  for (const member of members) {
    for (const absence of member.data.absences) {
      if (absence.date >= fromDate && absence.date <= toDate) {
        absences.push({ userId: member.userId, displayName: member.displayName, date: absence.date, type: absence.type, status: absence.status });
      }
    }
  }
  return absences.sort((first, second) => first.date.localeCompare(second.date) || first.displayName.localeCompare(second.displayName));
}

/** Entries of one person on one day that a company closure hides. */
export interface HiddenEntriesLine {
  userId: number;
  displayName: string;
  date: string;
  entryCount: number;
}

/** Entered times between two dates that do not count, because the day is a closure day (F11). */
export function entriesHiddenByClosures(members: readonly TeamMember[], fromDate: string, toDate: string): HiddenEntriesLine[] {
  const hiddenLines: HiddenEntriesLine[] = [];
  for (const member of members) {
    for (const day of computeDays(member.data, fromDate, toDate)) {
      if (day.absence === 'BETRIEBSFERIEN' && day.ignoredBlocks.length > 0) {
        hiddenLines.push({ userId: member.userId, displayName: member.displayName, date: day.date, entryCount: day.ignoredBlocks.length });
      }
    }
  }
  return hiddenLines;
}

/** One line of the daily staff plan (Personalplan, F24). */
export interface StaffPlanLine {
  userId: number;
  displayName: string;
  /** Child-time blocks of the day. Empty when the person is absent or free. */
  childBlocks: DayBlock[];
  absence: DayAbsenceType | null;
}

/** Who works with the children on this date, and when (F24). */
export function staffPlan(members: readonly TeamMember[], date: string): StaffPlanLine[] {
  return members.map((member) => {
    const day = computeDay(dayInputFor(member.data, date));
    return {
      userId: member.userId,
      displayName: member.displayName,
      childBlocks: day.blocks.filter((block) => block.kind === 'KIND' || block.kind === 'KIND_ANPASSUNG'),
      absence: day.absence,
    };
  });
}

/** Vacation overview of one year (F21). Company closures count as vacation days (Q1). */
export interface VacationOverview {
  year: number;
  entitlementDays: number;
  /** Confirmed vacation days plus closure days on workdays, including planned future days. 24.12. and 31.12. count 0.5. */
  takenDays: number;
  remainingDays: number;
}

/** Calculates entitlement, taken and remaining vacation days of a year. */
export function vacationOverview(data: PersonData, year: number): VacationOverview {
  const firstDate = makeIsoDate(year, 1, 1);
  const lastDate = makeIsoDate(year, 12, 31);
  const model = findModelForDate(data.models, lastDate);
  const entitlementDays = model?.vacationDaysPerYear ?? 0;
  const takenDays = computeDays(data, firstDate, lastDate)
    .filter((day) => day.absence === 'URLAUB' || day.absence === 'BETRIEBSFERIEN')
    .reduce((sum, day) => sum + (day.halfDayName !== null ? 0.5 : 1), 0);
  return { year, entitlementDays, takenDays, remainingDays: entitlementDays - takenDays };
}
