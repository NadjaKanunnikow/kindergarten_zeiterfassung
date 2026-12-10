import { findModelForDate, workdaysOfModel } from './dailyTarget';
import { computeDays, type DayResult } from './day';
import { addDays, startOfWeek } from './time';
import type { PersonData } from './types';

/** Calculated week from Monday to Sunday (F02). All values in minutes. */
export interface WeekResult {
  startDate: string;
  endDate: string;
  days: DayResult[];
  targetMinutes: number;
  actualMinutes: number;
  balanceMinutes: number;
  /** Planned Verfügungszeit of the week, less the share of absence days. */
  vzPlannedMinutes: number;
  /** Entered Verfügungszeit of the week that counts. */
  vzEnteredMinutes: number;
  /** Planned minus entered Verfügungszeit, never below zero. */
  vzOpenMinutes: number;
}

/** Sums the target, actual time and balance of a list of days. */
export function sumDays(days: readonly DayResult[]): { targetMinutes: number; actualMinutes: number; balanceMinutes: number } {
  let targetMinutes = 0;
  let actualMinutes = 0;
  for (const day of days) {
    targetMinutes += day.targetMinutes;
    actualMinutes += day.actualMinutes;
  }
  return { targetMinutes, actualMinutes, balanceMinutes: actualMinutes - targetMinutes };
}

/**
 * Planned VZ of the week, reduced in proportion to workdays that count as absence or lie before the model.
 * An absence day already contains its VZ share in the daily target. Rounded down to whole minutes.
 */
function plannedVzOfWeek(data: PersonData, days: readonly DayResult[], endDate: string): number {
  const model = findModelForDate(data.models, endDate);
  const modelWorkdayCount = model === null ? 0 : workdaysOfModel(model).length;
  if (model === null || modelWorkdayCount === 0) {
    return 0;
  }
  const presentWorkdayCount = days.filter((day) => day.isWorkday && day.absence === null).length;
  return Math.floor((model.vzMinutesPerWeek * Math.min(presentWorkdayCount, modelWorkdayCount)) / modelWorkdayCount);
}

/** Calculates the week (Monday to Sunday) that contains the date. */
export function computeWeek(data: PersonData, anyDateInWeek: string): WeekResult {
  const startDate = startOfWeek(anyDateInWeek);
  const endDate = addDays(startDate, 6);
  const days = computeDays(data, startDate, endDate);
  const vzEnteredMinutes = days
    .flatMap((day) => day.blocks)
    .filter((block) => block.kind === 'VERFUEGUNGSZEIT')
    .reduce((sum, block) => sum + (block.endMin - block.startMin), 0);
  const vzPlannedMinutes = plannedVzOfWeek(data, days, endDate);
  return {
    startDate,
    endDate,
    days,
    ...sumDays(days),
    vzPlannedMinutes,
    vzEnteredMinutes,
    vzOpenMinutes: Math.max(0, vzPlannedMinutes - vzEnteredMinutes),
  };
}
