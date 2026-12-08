import type { IsoDate } from "./model";

/**
 * Calendar-day arithmetic on "YYYY-MM-DD" strings, done in UTC so a day never
 * shifts with the server's timezone or daylight saving.
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toUtcMs(iso: IsoDate): number {
  const [year, month, day] = iso.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

/** iso + n days, e.g. addDays("2026-12-30", 3) = "2027-01-02". n may be negative. */
export function addDays(iso: IsoDate, n: number): IsoDate {
  return new Date(toUtcMs(iso) + n * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Whole days from `fromIso` to `toIso` (to − from); negative when `toIso` is earlier. */
export function daysBetween(fromIso: IsoDate, toIso: IsoDate): number {
  return Math.round((toUtcMs(toIso) - toUtcMs(fromIso)) / MS_PER_DAY);
}

/** The later of two dates. "YYYY-MM-DD" strings sort like dates. */
export function maxDate(a: IsoDate, b: IsoDate): IsoDate {
  return a > b ? a : b;
}

/** A whole number of days for sentences: "1 day", "19 days". */
export function formatDayCount(days: number): string {
  return `${days} ${days === 1 ? "day" : "days"}`;
}
