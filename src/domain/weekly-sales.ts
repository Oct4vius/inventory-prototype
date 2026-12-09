import { addDays } from "./dates";
import type { IsoDate, WeeklySales } from "./model";

/**
 * Only the weeks with all 7 days of data, so a partial week never reads as a sales drop.
 * Drops the week of the first sale when it started mid-week, and the current week, which
 * is not over on `asOf` (sales are counted up to the day before `asOf`).
 */
export function fullWeeks(weeks: WeeklySales[], firstSaleDate: IsoDate | null, asOf: IsoDate): WeeklySales[] {
  if (firstSaleDate === null) return [];
  return weeks.filter((week) => week.weekStart >= firstSaleDate && addDays(week.weekStart, 7) <= asOf);
}
