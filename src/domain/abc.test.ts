import { describe, expect, it } from "vitest";
import { BUSINESS_RULES } from "@/config/business-rules";
import { abcClasses } from "./abc";

describe("abcClasses", () => {
  it("classifies by the cumulative revenue share before each product", () => {
    // Shares before each product: 0%, 50%, 80%, 90%, 96%.
    const classes = abcClasses({ c1: 4, b2: 6, a1: 50, b1: 10, a2: 30 }, BUSINESS_RULES);
    expect(classes).toEqual({ a1: "A", a2: "A", b1: "B", b2: "B", c1: "C" });
  });

  it("makes a single product with all the revenue an A", () => {
    expect(abcClasses({ only: 1000 }, BUSINESS_RULES)).toEqual({ only: "A" });
  });

  it("puts products with no revenue in C", () => {
    expect(abcClasses({ seller: 100, dud: 0 }, BUSINESS_RULES)).toEqual({ seller: "A", dud: "C" });
  });

  it("makes everything C when total revenue is zero", () => {
    expect(abcClasses({ x: 0, y: 0 }, BUSINESS_RULES)).toEqual({ x: "C", y: "C" });
  });

  it("returns an empty map for no products", () => {
    expect(abcClasses({}, BUSINESS_RULES)).toEqual({});
  });

  it("breaks revenue ties by SKU so the result is stable", () => {
    // Two equal halves: x (first by SKU) starts at 0%, y at 50%. With a 40% A threshold, y is B.
    const rules = { ...BUSINESS_RULES, abc: { aCumulativeShare: 0.4, bCumulativeShare: 0.95 } };
    expect(abcClasses({ y: 50, x: 50 }, rules)).toEqual({ x: "A", y: "B" });
  });
});
