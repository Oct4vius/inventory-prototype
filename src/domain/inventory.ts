import type { OpenPurchaseOrder } from "./model";

/** Days the current stock lasts: units / dailyUnits. null when there is no demand (never runs out). */
export function daysOfCover(units: number, dailyUnits: number): number | null {
  return dailyUnits > 0 ? units / dailyUnits : null;
}

/**
 * z-scores of the standard normal distribution for common service levels.
 * A fixed statistical table (not a business threshold): the service level itself lives in config.
 */
const Z_BY_SERVICE_LEVEL: Record<number, number> = {
  0.9: 1.2816,
  0.95: 1.6449,
  0.975: 1.96,
  0.98: 2.0537,
  0.99: 2.3263,
};

/** z for a service level, e.g. 0.95 -> 1.6449. Throws for a level not in the table. */
export function zScore(serviceLevel: number): number {
  const z = Z_BY_SERVICE_LEVEL[serviceLevel];
  if (z === undefined) {
    const supported = Object.keys(Z_BY_SERVICE_LEVEL).join(", ");
    throw new Error(`Unsupported service level ${serviceLevel}. Use one of: ${supported}.`);
  }
  return z;
}

/**
 * Buffer against demand and lead-time variability, in whole units:
 * SS = ceil(z · √(LT·σd² + d²·σLT²)).
 */
export function safetyStock(input: {
  dailyUnits: number;
  dailySd: number;
  leadTimeDays: number;
  leadTimeSdDays: number;
  z: number;
}): number {
  const { dailyUnits, dailySd, leadTimeDays, leadTimeSdDays, z } = input;
  const demandVariance = leadTimeDays * dailySd ** 2;
  const leadTimeVariance = dailyUnits ** 2 * leadTimeSdDays ** 2;
  return Math.ceil(z * Math.sqrt(demandVariance + leadTimeVariance));
}

/** Stock level that triggers a reorder: ROP = d·LT + SS. */
export function reorderPoint(input: {
  dailyUnits: number;
  leadTimeDays: number;
  safetyStock: number;
}): number {
  return input.dailyUnits * input.leadTimeDays + input.safetyStock;
}

/** Units already ordered and not yet received: Σ qty of open POs. */
export function unitsOnOrder(openPOs: OpenPurchaseOrder[]): number {
  return openPOs.reduce((sum, po) => sum + po.qty, 0);
}
