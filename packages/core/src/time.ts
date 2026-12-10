/** Real minus sign (U+2212) for negative balances, as required by N03. */
export const MINUS_SIGN = '−';

const MINUTES_PER_DAY = 24 * 60;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(\d{1,2}):(\d{2})$/;

/** Parses "8:00" or "08:00" into minutes since midnight. Returns null for invalid input. */
export function parseTime(text: string): number | null {
  const match = TIME_PATTERN.exec(text.trim());
  if (!match) {
    return null;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 24 || minutes > 59 || (hours === 24 && minutes > 0)) {
    return null;
  }
  return hours * 60 + minutes;
}

/** Parses what people type as a time: "16", "1600", "930", "16:00", "16.00" or "16,30". Returns null for invalid input. */
export function parseTimeInput(text: string): number | null {
  const cleaned = text.trim().replace(/[.,]/, ':');
  if (cleaned.includes(':')) {
    return parseTime(cleaned);
  }
  if (!/^\d{1,4}$/.test(cleaned)) {
    return null;
  }
  const hoursText = cleaned.length <= 2 ? cleaned : cleaned.slice(0, -2);
  const minutesText = cleaned.length <= 2 ? '00' : cleaned.slice(-2);
  return parseTime(`${hoursText}:${minutesText}`);
}

/** Formats minutes since midnight as clock time, e.g. 480 → "8:00". */
export function formatTime(minutesSinceMidnight: number): string {
  const hours = Math.floor(minutesSinceMidnight / 60);
  const minutes = minutesSinceMidnight % 60;
  return `${hours}:${String(minutes).padStart(2, '0')}`;
}

/** Formats a duration without sign, e.g. 324 → "5 Std. 24 Min.". Negative input is shown as its amount. */
export function formatDuration(totalMinutes: number): string {
  const amount = Math.abs(Math.trunc(totalMinutes));
  const hours = Math.floor(amount / 60);
  const minutes = amount % 60;
  return `${hours} Std. ${minutes} Min.`;
}

/** Formats a balance with sign: "+0 Std. 45 Min.", "−0 Std. 6 Min.", "0 Std. 0 Min.". */
export function formatBalance(totalMinutes: number): string {
  if (totalMinutes === 0) {
    return formatDuration(0);
  }
  const sign = totalMinutes > 0 ? '+' : MINUS_SIGN;
  return `${sign}${formatDuration(totalMinutes)}`;
}

/** Returns true when the minute value is a valid clock time of one day (0 to 1440). */
export function isValidMinuteOfDay(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= MINUTES_PER_DAY;
}

// ---------- Calendar helpers on ISO date strings (YYYY-MM-DD), always computed in UTC ----------

function toUtcDate(isoDate: string): Date {
  const match = ISO_DATE_PATTERN.exec(isoDate);
  if (!match) {
    throw new Error(`Invalid ISO date: ${isoDate}`);
  }
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

function fromUtcDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Returns true for a real calendar date in the form YYYY-MM-DD. */
export function isIsoDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) {
    return false;
  }
  return fromUtcDate(toUtcDate(value)) === value;
}

/** Builds an ISO date from year, month (1-12) and day. */
export function makeIsoDate(year: number, month: number, day: number): string {
  return fromUtcDate(new Date(Date.UTC(year, month - 1, day)));
}

/** Adds a number of days (may be negative) to an ISO date. */
export function addDays(isoDate: string, days: number): string {
  const date = toUtcDate(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  return fromUtcDate(date);
}

/** Adds months to an ISO date. The day is clamped to the last day of the target month. */
export function addMonths(isoDate: string, months: number): string {
  const { year, month, day } = splitIsoDate(isoDate);
  const firstOfTarget = new Date(Date.UTC(year, month - 1 + months, 1));
  const targetYear = firstOfTarget.getUTCFullYear();
  const targetMonth = firstOfTarget.getUTCMonth() + 1;
  const clampedDay = Math.min(day, daysInMonth(targetYear, targetMonth));
  return makeIsoDate(targetYear, targetMonth, clampedDay);
}

/** Splits an ISO date into its numeric parts. */
export function splitIsoDate(isoDate: string): { year: number; month: number; day: number } {
  const date = toUtcDate(isoDate);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

/** ISO weekday: 1 = Monday ... 7 = Sunday. */
export function isoWeekday(isoDate: string): number {
  const weekday = toUtcDate(isoDate).getUTCDay();
  return weekday === 0 ? 7 : weekday;
}

/** Returns the Monday of the week that contains the date. */
export function startOfWeek(isoDate: string): string {
  return addDays(isoDate, 1 - isoWeekday(isoDate));
}

/** Number of days in a month (month 1-12). */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Returns all ISO dates from start to end, both inclusive. */
export function dateRange(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  for (let date = startDate; date <= endDate; date = addDays(date, 1)) {
    dates.push(date);
  }
  return dates;
}

/** Converts "YYYY-MM" into the first and last date of that month. */
export function monthBounds(yearMonth: string): { firstDate: string; lastDate: string } {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!match) {
    throw new Error(`Invalid month: ${yearMonth}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  return {
    firstDate: makeIsoDate(year, month, 1),
    lastDate: makeIsoDate(year, month, daysInMonth(year, month)),
  };
}

/** Returns "YYYY-MM" of an ISO date. */
export function yearMonthOf(isoDate: string): string {
  return isoDate.slice(0, 7);
}

/** Formats an ISO date for display, e.g. "2026-11-05" → "05.11.2026". */
export function formatDateGerman(isoDate: string): string {
  const { year, month, day } = splitIsoDate(isoDate);
  return `${String(day).padStart(2, '0')}.${String(month).padStart(2, '0')}.${year}`;
}

/** German weekday names, index 1 = Montag. */
export const WEEKDAY_NAMES = ['', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

/** Short German weekday names, index 1 = Mo. */
export const WEEKDAY_SHORT_NAMES = ['', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/** German month names, index 1 = Januar. */
export const MONTH_NAMES = [
  '',
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
];
