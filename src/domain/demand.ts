import type { BusinessRules } from "@/config/business-rules";
import type { DemandEstimate } from "./contracts";
import { daysBetween } from "./dates";
import type { DemandStats, IsoDate } from "./model";

/**
 * Average units per day over a window, counting only the days the product existed:
 * units / min(windowDays, historyDays). 0 when the product has never sold.
 */
function windowAverage(units: number, windowDays: number, historyDays: number): number {
  const days = Math.min(windowDays, historyDays);
  return days > 0 ? units / days : 0;
}

/** x limited to the range [min, max]. */
function clamp(x: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, x));
}

/**
 * Forecast daily demand for one product.
 * historyDays = as_of − first sale (0 if never sold).
 * avgShort = units28d / min(28, historyDays); avgLong = units90d / min(90, historyDays).
 * blended = w·avgShort + (1 − w)·avgLong, with w = rules.demand.shortWindowWeight.
 * trend = clamp(units90d / units90dYearAgo): the same 90 days one year apart, so the season cancels out.
 * trend = 1 with under lag + 90 days (455) of history, or no sales in the year-ago window.
 * dailyUnits = blended × trend.
 */
export function estimateDemand(
  stats: DemandStats,
  asOf: IsoDate,
  rules: BusinessRules,
): DemandEstimate {
  const { shortWindowDays, longWindowDays, shortWindowWeight, trendLagDays, trendClamp } = rules.demand;
  const historyDays = stats.firstSaleDate ? daysBetween(stats.firstSaleDate, asOf) : 0;

  const avgShort = windowAverage(stats.units28d, shortWindowDays, historyDays);
  const avgLong = windowAverage(stats.units90d, longWindowDays, historyDays);
  const blended = shortWindowWeight * avgShort + (1 - shortWindowWeight) * avgLong;

  // The trend compares the last long window with the same window one lag earlier,
  // so the product must have sold through both: lag + long window days of history.
  const hasTrendHistory = historyDays >= trendLagDays + longWindowDays && stats.units90dYearAgo > 0;
  const trendFactor = hasTrendHistory
    ? clamp(stats.units90d / stats.units90dYearAgo, trendClamp.min, trendClamp.max)
    : 1;

  return {
    dailyUnits: blended * trendFactor,
    dailySd: stats.dailySd90d,
    trendFactor,
    historyDays,
    isNewProduct: historyDays < rules.newProduct.minHistoryDays,
  };
}
