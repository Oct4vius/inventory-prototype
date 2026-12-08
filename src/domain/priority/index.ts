import type { BusinessRules } from "@/config/business-rules";
import type {
  FindingTone,
  PriorityFinding,
  PriorityItem,
  PriorityRule,
  ProductContext,
} from "../contracts";
import { daysOfCover } from "../inventory";
import { excessRule } from "./excess-rule";
import { lateSupplierRule } from "./late-supplier-rule";
import { stockoutRule } from "./stockout-rule";

/** Every priority reason. Open/closed: a new reason is a new module appended here. */
export const PRIORITY_RULES: PriorityRule[] = [stockoutRule, excessRule, lateSupplierRule];

const TONE_SEVERITY: Record<FindingTone, number> = { critical: 3, warning: 2, info: 1 };

/** Run every rule on one product; findings sorted by impact, highest first. */
function findingsFor(
  ctx: ProductContext,
  rules: BusinessRules,
  registry: PriorityRule[],
): PriorityFinding[] {
  const findings: PriorityFinding[] = [];
  for (const rule of registry) {
    const result = rule.evaluate(ctx, rules);
    if (result) findings.push({ ruleId: rule.id, label: rule.label, tone: rule.tone, ...result });
  }
  return findings.sort((a, b) => b.impactUsd - a.impactUsd);
}

/** Severity of the most severe finding (critical > warning > info). */
function mostSevere(item: PriorityItem): number {
  return Math.max(...item.findings.map((finding) => TONE_SEVERITY[finding.tone]));
}

/**
 * The priority view: products with at least one finding, ranked by money impact.
 * Item impact = max of its findings' impact (not the sum: the same money is not counted twice).
 * Order: impact desc, then most severe tone, then SKU.
 */
export function rankPriorities(
  contexts: ProductContext[],
  rules: BusinessRules,
  registry: PriorityRule[] = PRIORITY_RULES,
): PriorityItem[] {
  const items: PriorityItem[] = [];
  for (const ctx of contexts) {
    const findings = findingsFor(ctx, rules, registry);
    if (findings.length === 0) continue;
    items.push({
      sku: ctx.product.sku,
      name: ctx.product.name,
      category: ctx.product.category,
      onHand: ctx.position.onHand,
      daysOfCover: daysOfCover(ctx.position.onHand, ctx.demand.dailyUnits),
      findings,
      impactUsd: Math.max(...findings.map((finding) => finding.impactUsd)),
    });
  }
  return items.sort(
    (a, b) => b.impactUsd - a.impactUsd || mostSevere(b) - mostSevere(a) || a.sku.localeCompare(b.sku),
  );
}
