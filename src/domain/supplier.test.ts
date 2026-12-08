import { describe, expect, it } from "vitest";
import { BUSINESS_RULES } from "@/config/business-rules";
import type { SupplierPoStats } from "./model";
import {
  effectiveLeadTimeDays,
  reliabilityFor,
  supplierName,
  supplierReliability,
} from "./supplier";
import { makeContext, makeOption, makeReliability } from "./test-helpers";

function poStats(overrides: Partial<SupplierPoStats> = {}): SupplierPoStats {
  return {
    code: "ACME",
    name: "Acme Corp",
    country: "US",
    paymentTermsDays: 30,
    receivedCount: 25,
    onTimeCount: 12,
    avgDaysLate: 6.4,
    delaySdDays: 4.5,
    openCount: 2,
    openLateCount: 1,
    ...overrides,
  };
}

describe("supplierReliability", () => {
  it("computes the on-time rate from received POs", () => {
    expect(supplierReliability(poStats(), BUSINESS_RULES)).toEqual({
      supplierCode: "ACME",
      onTimeRate: 0.48, // 12 / 25
      avgDaysLate: 6.4,
      leadTimeSdDays: 4.5,
      basedOnPOs: 25,
      isDefault: false,
    });
  });

  it("uses the defaults with fewer than 5 received POs", () => {
    expect(supplierReliability(poStats({ receivedCount: 4, onTimeCount: 0 }), BUSINESS_RULES)).toEqual({
      supplierCode: "ACME",
      onTimeRate: 0.85,
      avgDaysLate: 0,
      leadTimeSdDays: 3,
      basedOnPOs: 4,
      isDefault: true,
    });
  });

  it("uses its own history from exactly 5 received POs", () => {
    const r = supplierReliability(poStats({ receivedCount: 5, onTimeCount: 5 }), BUSINESS_RULES);
    expect(r.isDefault).toBe(false);
    expect(r.onTimeRate).toBe(1);
  });

  it("uses the defaults for a supplier with no history at all", () => {
    const r = supplierReliability(poStats({ receivedCount: 0, onTimeCount: 0 }), BUSINESS_RULES);
    expect(r.isDefault).toBe(true);
    expect(r.basedOnPOs).toBe(0);
  });
});

describe("reliabilityFor", () => {
  it("returns the supplier's entry from the context", () => {
    const acme = makeReliability({ onTimeRate: 0.6 });
    const ctx = makeContext({ reliability: { ACME: acme } });
    expect(reliabilityFor(ctx, "ACME", BUSINESS_RULES)).toBe(acme);
  });

  it("falls back to the defaults when the supplier is missing", () => {
    const r = reliabilityFor(makeContext(), "BETA", BUSINESS_RULES);
    expect(r).toEqual({
      supplierCode: "BETA",
      onTimeRate: 0.85,
      avgDaysLate: 0,
      leadTimeSdDays: 3,
      basedOnPOs: 0,
      isDefault: true,
    });
  });
});

describe("supplierName", () => {
  it("returns the display name, or the code when unknown", () => {
    const ctx = makeContext();
    expect(supplierName(ctx, "ACME")).toBe("Acme Corp");
    expect(supplierName(ctx, "ZETA")).toBe("ZETA");
  });
});

describe("effectiveLeadTimeDays", () => {
  it("adds the average delay, rounded to whole days", () => {
    expect(effectiveLeadTimeDays(makeOption({ leadTimeDays: 30 }), makeReliability({ avgDaysLate: 6.4 }))).toBe(36);
    expect(effectiveLeadTimeDays(makeOption({ leadTimeDays: 30 }), makeReliability({ avgDaysLate: 6.5 }))).toBe(37);
  });
  it("is the quoted lead time for a punctual supplier", () => {
    expect(effectiveLeadTimeDays(makeOption({ leadTimeDays: 30 }), makeReliability({ avgDaysLate: 0 }))).toBe(30);
  });
});
