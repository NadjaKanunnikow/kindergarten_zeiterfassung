import { computeDays, type DayResult } from './day';
import { addDays, monthBounds } from './time';
import type { PersonData } from './types';
import { sumDays } from './week';

/** From this balance on (exclusive) the person and the management get a hint (F22). */
export const OVERTIME_HINT_THRESHOLD_MINUTES = 40 * 60;

/** Data of the monthly statement (Monatsnachweis, F20). All values in minutes. */
export interface MonthResult {
  yearMonth: string;
  days: DayResult[];
  targetMinutes: number;
  actualMinutes: number;
  /** Balance of this month only. */
  balanceMinutes: number;
  /** Balance of all earlier months (Übertrag Vormonat). */
  carryOverMinutes: number;
  /** carryOverMinutes plus balance of this month (neuer Stand). */
  newBalanceMinutes: number;
}

/** Date of the first work model, or null when the person has none. Balances start on this date. */
export function firstModelDate(data: PersonData): string | null {
  if (data.models.length === 0) {
    return null;
  }
  return data.models.reduce((earliest, model) => (model.validFrom < earliest ? model.validFrom : earliest), data.models[0].validFrom);
}

/** Balance from the start of the first work model up to and including endDate. Never stored, always calculated. */
export function computeBalanceUntil(data: PersonData, endDate: string): number {
  const startDate = firstModelDate(data);
  if (startDate === null || endDate < startDate) {
    return 0;
  }
  return sumDays(computeDays(data, startDate, endDate)).balanceMinutes;
}

/** Carry-over into a month: the balance of every earlier month. It continues over the turn of the year. */
export function computeCarryOver(data: PersonData, yearMonth: string): number {
  const { firstDate } = monthBounds(yearMonth);
  return computeBalanceUntil(data, addDays(firstDate, -1));
}

/** Calculates the monthly statement with a given carry-over. */
export function computeMonth(data: PersonData, yearMonth: string, carryOverMinutes: number): MonthResult {
  const { firstDate, lastDate } = monthBounds(yearMonth);
  const days = computeDays(data, firstDate, lastDate);
  const totals = sumDays(days);
  return {
    yearMonth,
    days,
    ...totals,
    carryOverMinutes,
    newBalanceMinutes: carryOverMinutes + totals.balanceMinutes,
  };
}

/** Calculates the monthly statement including the carry-over from all earlier months. */
export function buildMonthReport(data: PersonData, yearMonth: string): MonthResult {
  return computeMonth(data, yearMonth, computeCarryOver(data, yearMonth));
}

/** True when the balance is above +40 hours (F22). */
export function needsOvertimeHint(balanceMinutes: number): boolean {
  return balanceMinutes > OVERTIME_HINT_THRESHOLD_MINUTES;
}
