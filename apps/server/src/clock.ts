/** Today as ISO date in the local time zone of the office PC. */
export function todayIso(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Current time as ISO timestamp for created/changed columns. */
export function nowIso(now: Date = new Date()): string {
  return now.toISOString();
}
