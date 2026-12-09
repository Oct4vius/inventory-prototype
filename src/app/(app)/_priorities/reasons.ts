import { z } from "zod";
import type { PriorityFinding, PriorityItem } from "@/domain/contracts";

/** One "filter by reason" option: a priority rule present in today's list, with how many products it flags. */
export type ReasonOption = { ruleId: string; label: string; count: number };

/**
 * The reasons present in the items, in order of first appearance. The items are ranked by
 * money impact, so the reason behind the biggest problem comes first.
 */
export function reasonOptions(items: PriorityItem[]): ReasonOption[] {
  const byRule = new Map<string, ReasonOption>();
  for (const item of items) {
    for (const finding of item.findings) {
      const option = byRule.get(finding.ruleId) ?? { ruleId: finding.ruleId, label: finding.label, count: 0 };
      option.count += 1;
      byRule.set(finding.ruleId, option);
    }
  }
  return [...byRule.values()];
}

/**
 * The `?reason=` search param, validated against the reasons actually present.
 * Anything else (unknown id, repeated param, missing) means "All": null.
 */
export function parseReason(raw: unknown, options: ReasonOption[]): string | null {
  const ids = options.map((option) => option.ruleId);
  const parsed = z
    .string()
    .refine((id) => ids.includes(id))
    .safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/**
 * The finding a row describes: the filtered reason's when a filter is on (a product flagged for
 * a late supplier shows the late PO, even when its stock-out risk is bigger), else the top one,
 * which is the one the row is ranked by.
 */
export function focusFinding(item: PriorityItem, reason: string | null): PriorityFinding {
  return item.findings.find((finding) => finding.ruleId === reason) ?? item.findings[0];
}

/** Pure and shared with the "Ask the data" tools, so it lives in the domain. */
export { filterByReason } from "@/domain/priority/filter";
