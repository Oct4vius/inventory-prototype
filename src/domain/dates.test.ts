import { describe, expect, it } from "vitest";
import { addDays, daysBetween, formatDayCount, maxDate } from "./dates";

describe("addDays", () => {
  it("adds days across a month and a year", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
  });
  it("subtracts with a negative n", () => {
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("handles a leap day", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });
  it("returns the same date for 0", () => {
    expect(addDays("2026-12-08", 0)).toBe("2026-12-08");
  });
});

describe("daysBetween", () => {
  it("counts whole days from -> to", () => {
    expect(daysBetween("2026-12-08", "2026-12-21")).toBe(13);
  });
  it("is negative when to is earlier", () => {
    expect(daysBetween("2026-12-08", "2026-11-29")).toBe(-9);
  });
  it("is not affected by daylight-saving changes", () => {
    expect(daysBetween("2026-03-01", "2026-04-01")).toBe(31);
  });
});

describe("maxDate", () => {
  it("returns the later date", () => {
    expect(maxDate("2026-11-29", "2026-12-08")).toBe("2026-12-08");
    expect(maxDate("2027-01-09", "2026-12-08")).toBe("2027-01-09");
  });
});

describe("formatDayCount", () => {
  it("uses the singular for one day", () => {
    expect(formatDayCount(1)).toBe("1 day");
    expect(formatDayCount(19)).toBe("19 days");
    expect(formatDayCount(0)).toBe("0 days");
  });
});
