import { z } from "zod";
import type { PriorityItem } from "@/domain/contracts";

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

/** Items flagged by the given reason; all items when reason is null. Ranking order is kept. */
export function filterByReason(items: PriorityItem[], reason: string | null): PriorityItem[] {
  if (reason === null) return items;
  return items.filter((item) => item.findings.some((finding) => finding.ruleId === reason));
}
