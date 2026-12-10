import { addDays, makeIsoDate } from './time';

/** Easter Sunday of a year (Gregorian calendar, anonymous algorithm). */
export function easterSunday(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return makeIsoDate(year, month, day);
}

/** Public holidays in Lower Saxony (Niedersachsen) for one year, keyed by ISO date. */
export function holidaysOfYear(year: number): Map<string, string> {
  const easter = easterSunday(year);
  return new Map<string, string>([
    [makeIsoDate(year, 1, 1), 'Neujahr'],
    [addDays(easter, -2), 'Karfreitag'],
    [addDays(easter, 1), 'Ostermontag'],
    [makeIsoDate(year, 5, 1), 'Tag der Arbeit'],
    [addDays(easter, 39), 'Christi Himmelfahrt'],
    [addDays(easter, 50), 'Pfingstmontag'],
    [makeIsoDate(year, 10, 3), 'Tag der Deutschen Einheit'],
    [makeIsoDate(year, 10, 31), 'Reformationstag'],
    [makeIsoDate(year, 12, 25), '1. Weihnachtstag'],
    [makeIsoDate(year, 12, 26), '2. Weihnachtstag'],
  ]);
}

const HALF_DAYS = new Map<string, string>([
  ['12-24', 'Heiligabend'],
  ['12-31', 'Silvester'],
]);

/** Name of a half working day (24.12. Heiligabend, 31.12. Silvester), or null. Target and vacation count half. */
export function halfDayName(isoDate: string): string | null {
  return HALF_DAYS.get(isoDate.slice(5)) ?? null;
}

const holidayCache = new Map<number, Map<string, string>>();

/** Name of the public holiday on this date, or null. */
export function holidayName(isoDate: string): string | null {
  const year = Number(isoDate.slice(0, 4));
  let holidays = holidayCache.get(year);
  if (!holidays) {
    holidays = holidaysOfYear(year);
    holidayCache.set(year, holidays);
  }
  return holidays.get(isoDate) ?? null;
}
