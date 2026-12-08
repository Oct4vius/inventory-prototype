import { daysBetween } from "@/domain/dates";

/** Seed-only date helpers. General date arithmetic lives in src/domain/dates. */

/** 1 = Jan 1 ... 365/366 = Dec 31. */
export function dayOfYear(isoDate: string): number {
  return daysBetween(`${isoDate.slice(0, 4)}-01-01`, isoDate) + 1;
}

export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}
