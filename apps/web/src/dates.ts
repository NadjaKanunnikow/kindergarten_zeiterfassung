/** Today as ISO date in the local time zone of the device. */
export function todayIso(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Current month as "YYYY-MM". */
export function currentYearMonth(now: Date = new Date()): string {
  return todayIso(now).slice(0, 7);
}
