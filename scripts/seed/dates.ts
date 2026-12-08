/** Calendar-date helpers on "YYYY-MM-DD" strings, always in UTC so timezones never shift a day. */

const DAY_MS = 24 * 60 * 60 * 1000;

function toUtcMs(isoDate: string): number {
  const [year, month, day] = isoDate.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

export function addDays(isoDate: string, days: number): string {
  return new Date(toUtcMs(isoDate) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS);
}

/** 1 = Jan 1 ... 365/366 = Dec 31. */
export function dayOfYear(isoDate: string): number {
  return daysBetween(`${isoDate.slice(0, 4)}-01-01`, isoDate) + 1;
}

export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}
