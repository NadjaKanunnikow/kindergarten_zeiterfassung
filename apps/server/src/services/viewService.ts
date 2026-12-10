import {
  buildMonthReport,
  computeBalanceUntil,
  computeWeek,
  entriesHiddenByClosures,
  isIsoDate,
  needsOvertimeHint,
  staffPlan,
  teamAbsences,
  vacationOverview,
  type HiddenEntriesLine,
  type MonthResult,
  type StaffPlanLine,
  type TeamAbsence,
  type TeamMember,
  type VacationOverview,
  type WeekResult,
} from '@kita/core';
import type { Db } from '../db/connection';
import { badRequest, notFound } from '../errors';
import { listAbsences, type StoredAbsence } from '../repo/absences';
import { loadPersonData } from '../repo/personData';
import { getDeadlineDay } from '../repo/settings';
import { findUserById, listActiveUsers, type User } from '../repo/users';

/** Everything the page "Meine Woche" shows. */
export interface WeekView {
  user: User;
  today: string;
  week: WeekResult;
  absences: StoredAbsence[];
  /** Balance from the first work model up to today (Gesamtstand). */
  balanceTodayMinutes: number;
  overtimeHint: boolean;
  deadlineDay: number;
}

/** Everything the monthly statement shows. */
export interface MonthView {
  user: User;
  month: MonthResult;
}

/** One person in the overview of the management. */
export interface BalanceLine {
  user: User;
  balanceTodayMinutes: number;
  overtimeHint: boolean;
}

function loadUser(db: Db, userId: number): User {
  const user = findUserById(db, userId);
  if (user === null) {
    throw notFound('Die Person wurde nicht gefunden.');
  }
  return user;
}

function requireDate(value: unknown, fallback: string): string {
  const date = typeof value === 'string' && value !== '' ? value : fallback;
  if (!isIsoDate(date)) {
    throw badRequest('Bitte ein gültiges Datum angeben.');
  }
  return date;
}

/** Builds the week view of a user for the week that contains the date. */
export function buildWeekView(db: Db, userId: number, rawDate: unknown, today: string): WeekView {
  const user = loadUser(db, userId);
  const date = requireDate(rawDate, today);
  const data = loadPersonData(db, userId);
  const week = computeWeek(data, date);
  const balanceTodayMinutes = computeBalanceUntil(data, today);
  return {
    user,
    today,
    week,
    absences: listAbsences(db, userId, week.startDate, week.endDate),
    balanceTodayMinutes,
    overtimeHint: needsOvertimeHint(balanceTodayMinutes),
    deadlineDay: getDeadlineDay(db),
  };
}

/** Builds the monthly statement of a user (F20). */
export function buildMonthView(db: Db, userId: number, rawMonth: unknown, today: string): MonthView {
  const user = loadUser(db, userId);
  const yearMonth = typeof rawMonth === 'string' && rawMonth !== '' ? rawMonth : today.slice(0, 7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(yearMonth)) {
    throw badRequest('Bitte einen gültigen Monat angeben.');
  }
  return { user, month: buildMonthReport(loadPersonData(db, userId), yearMonth) };
}

/** Builds the vacation overview of a user (F21). */
export function buildVacationView(db: Db, userId: number, rawYear: unknown, today: string): VacationOverview {
  const year = rawYear === undefined || rawYear === '' ? Number(today.slice(0, 4)) : Number(rawYear);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw badRequest('Bitte ein gültiges Jahr angeben.');
  }
  return vacationOverview(loadPersonData(db, userId), year);
}

function loadTeamMembers(db: Db): TeamMember[] {
  return listActiveUsers(db).map((user) => ({ userId: user.id, displayName: user.displayName, data: loadPersonData(db, user.id) }));
}

/** Absences of all active people in a date range (F14). */
export function buildTeamAbsences(db: Db, rawFrom: unknown, rawTo: unknown, today: string): TeamAbsence[] {
  const fromDate = requireDate(rawFrom, today);
  const toDate = requireDate(rawTo, fromDate);
  return teamAbsences(loadTeamMembers(db), fromDate, toDate);
}

/** Entered times of active people that a closure between the dates hides (F11). */
export function buildHiddenEntries(db: Db, fromDate: string, toDate: string): HiddenEntriesLine[] {
  return entriesHiddenByClosures(loadTeamMembers(db), fromDate, toDate);
}

/** Staff plan of one day (F24). */
export function buildStaffPlan(db: Db, rawDate: unknown, today: string): StaffPlanLine[] {
  return staffPlan(loadTeamMembers(db), requireDate(rawDate, today));
}

/** Current balance of every active person, with the +40 hours hint (F22). */
export function buildBalanceOverview(db: Db, today: string): BalanceLine[] {
  return listActiveUsers(db).map((user) => {
    const balanceTodayMinutes = computeBalanceUntil(loadPersonData(db, user.id), today);
    return { user, balanceTodayMinutes, overtimeHint: needsOvertimeHint(balanceTodayMinutes) };
  });
}
