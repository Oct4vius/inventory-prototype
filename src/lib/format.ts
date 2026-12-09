/**
 * Shared display formatting. Every number on screen goes through these helpers,
 * so money, units, dates and days of cover look the same everywhere.
 * Pure functions: safe to use from domain sentences, UI and AI tool output.
 */

import type { Cell, ColumnFormat } from "@/ai/contracts";

const LOCALE = "en-US";

const usdFormat = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const usdCentsFormat = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const usdCompactFormat = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});
const unitsFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const percentFormat = new Intl.NumberFormat(LOCALE, { style: "percent", maximumFractionDigits: 0 });
const decimalFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 4 });
// Dates are calendar days: format in UTC so the day never shifts with the viewer's timezone.
const dateFormat = new Intl.DateTimeFormat(LOCALE, { month: "short", day: "numeric", timeZone: "UTC" });
const dateWithYearFormat = new Intl.DateTimeFormat(LOCALE, {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/** $12,345 (or $12.3K with compact, $25.92 with cents: for unit prices and costs). */
export function formatUsd(value: number, options: { compact?: boolean; cents?: boolean } = {}): string {
  if (options.cents) return usdCentsFormat.format(value);
  return (options.compact ? usdCompactFormat : usdFormat).format(value);
}

/** 1,234 units, rounded to whole units. */
export function formatUnits(value: number): string {
  return unitsFormat.format(value);
}

/** 0.82 -> "82%". */
/** "+12%" or "−8%": a change, always signed. Rounds like formatPercent ("0%" when flat). */
export function formatSignedPercent(ratio: number): string {
  const text = formatPercent(Math.abs(ratio));
  if (text === "0%") return text;
  return `${ratio > 0 ? "+" : "−"}${text}`;
}

export function formatPercent(ratio: number): string {
  return percentFormat.format(ratio);
}

/** "2026-12-21" -> "Dec 21" (or "Dec 21, 2026" with year). */
/** A plain number with up to 4 decimals and no float noise: 0.3 (not 0.30000000000000004), 1.6449. For weights, limits and z. */
export function formatDecimal(value: number): string {
  return decimalFormat.format(value);
}

export function formatDate(isoDate: string, options: { withYear?: boolean } = {}): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (options.withYear ? dateWithYearFormat : dateFormat).format(date);
}

/** A number of days for sentences, rounded: "1 day", "19 days". */
export function formatDayCount(days: number): string {
  const rounded = Math.round(days);
  return `${rounded} ${rounded === 1 ? "day" : "days"}`;
}

/** Days of cover for display. null means no demand, so stock never runs out. */
export function formatDaysOfCover(days: number | null): string {
  if (days === null) return "No demand";
  if (days >= 999) return "999+ days";
  // Rounded down so cover is never overstated.
  return formatDayCount(Math.floor(days));
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}/;

/** Shown for a missing value in a table cell. */
export const EMPTY_CELL = "—";

/** How each column format of an AI tool table is printed: one existing helper per format. */
const CELL_FORMATTERS: Record<Exclude<ColumnFormat, "text" | "date">, (value: number) => string> = {
  usd: (value) => formatUsd(value),
  units: formatUnits,
  /** Days of cover: rounded down, 999+ when huge. */
  cover: formatDaysOfCover,
  /** A plain count of days (lead time, days late, payment terms). */
  days: formatDayCount,
  percent: formatPercent,
  decimal: formatDecimal,
};

/**
 * One cell of a tool table ("Ask the data"), formatted by its column format.
 * null is "—", except in a cover column, where null means no demand (as everywhere in the app).
 * A value of the wrong type for its format is printed as is rather than throwing.
 */
export function formatCell(value: Cell, format: ColumnFormat): string {
  if (value === null) return format === "cover" ? formatDaysOfCover(null) : EMPTY_CELL;
  if (format === "text") return String(value);
  if (format === "date") {
    // Only a calendar date (or a timestamp that starts with one) is reformatted; anything else shows as is.
    const isoDay = typeof value === "string" ? ISO_DAY.exec(value)?.[0] : undefined;
    return isoDay ? formatDate(isoDay, { withYear: true }) : String(value);
  }
  return typeof value === "number" ? CELL_FORMATTERS[format](value) : value;
}
