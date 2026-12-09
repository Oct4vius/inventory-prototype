import { describe, expect, it } from "vitest";
import { formatDate, formatDayCount, formatDaysOfCover, formatDecimal, formatPercent, formatSignedPercent, formatUnits, formatUsd } from "./format";

describe("formatUsd", () => {
  it("rounds to whole dollars with separators", () => {
    expect(formatUsd(12345.67)).toBe("$12,346");
  });
  it("supports a compact form", () => {
    expect(formatUsd(1_250_000, { compact: true })).toBe("$1.3M");
  });
  it("formats zero", () => {
    expect(formatUsd(0)).toBe("$0");
  });
});

describe("formatUnits", () => {
  it("rounds to whole units with separators", () => {
    expect(formatUnits(1234.4)).toBe("1,234");
  });
});

describe("formatPercent", () => {
  it("turns a ratio into a whole percentage", () => {
    expect(formatPercent(0.824)).toBe("82%");
  });
});

describe("formatDate", () => {
  it("formats an ISO calendar date without timezone shift", () => {
    expect(formatDate("2026-12-01")).toBe("Dec 1");
    expect(formatDate("2026-01-01", { withYear: true })).toBe("Jan 1, 2026");
  });
});

describe("formatDaysOfCover", () => {
  it("shows whole days, rounded down so cover is never overstated", () => {
    expect(formatDaysOfCover(12.9)).toBe("12 days");
    expect(formatDaysOfCover(1)).toBe("1 day");
  });
  it("handles no demand", () => {
    expect(formatDaysOfCover(null)).toBe("No demand");
  });
  it("caps very large values", () => {
    expect(formatDaysOfCover(5000)).toBe("999+ days");
  });
});

describe("formatDayCount", () => {
  it("rounds and pluralises", () => {
    expect(formatDayCount(1)).toBe("1 day");
    expect(formatDayCount(19)).toBe("19 days");
    expect(formatDayCount(0)).toBe("0 days");
    expect(formatDayCount(2.45)).toBe("2 days");
  });
});

describe("formatDecimal", () => {
  it("prints up to 4 decimals without float noise", () => {
    expect(formatDecimal(1 - 0.7)).toBe("0.3");
    expect(formatDecimal(1.6448536)).toBe("1.6449");
    expect(formatDecimal(2)).toBe("2");
  });
});

describe("formatUsd with cents", () => {
  it("keeps two decimals for unit prices and costs", () => {
    expect(formatUsd(25.92, { cents: true })).toBe("$25.92");
    expect(formatUsd(28.8, { cents: true })).toBe("$28.80");
  });
});

describe("formatSignedPercent", () => {
  it("signs a change and prints a flat one as 0%", () => {
    expect(formatSignedPercent(0.12)).toBe("+12%");
    expect(formatSignedPercent(-0.08)).toBe("−8%");
    expect(formatSignedPercent(0.003)).toBe("0%");
  });
});
