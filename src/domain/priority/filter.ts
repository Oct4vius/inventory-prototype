import type { PriorityItem } from "../contracts";

/**
 * Items flagged by the given reason (a priority rule id); all items when reason is null.
 * Ranking order is kept. Shared by the priority view and the "Ask the data" tools.
 */
export function filterByReason(items: PriorityItem[], reason: string | null): PriorityItem[] {
  if (reason === null) return items;
  return items.filter((item) => item.findings.some((finding) => finding.ruleId === reason));
}
