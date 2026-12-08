import type { BusinessRules } from "@/config/business-rules";
import { formatDayCount, formatPercent, formatUnits, formatUsd } from "@/lib/format";
import type {
  ProductContext,
  ReorderRecommendation,
  SupplierCostFactor,
  SupplierOptionDraft,
  SupplierOptionEvaluation,
  SupplierReliability,
} from "../contracts";
import { addDays, daysBetween } from "../dates";
import { reorderPoint, safetyStock, unitsOnOrder, zScore } from "../inventory";
import type { IsoDate, ProductSupplierOption } from "../model";
import { estimatedArrival } from "../stockout";
import { effectiveLeadTimeDays, reliabilityFor, supplierName } from "../supplier";
import { lostMarginFactor, purchaseCostFactor, SUPPLIER_FACTORS } from "./factors";

/** Planning figures for one supplier option that the draft does not carry. */
type OptionPlan = {
  /** Effective lead time: quoted + the supplier's average delay. */
  leadTimeDays: number;
  safetyStock: number;
  reorderPoint: number;
  /** Order quantity before the MOQ is applied. */
  rawQty: number;
};

type Candidate = { plan: OptionPlan; evaluation: SupplierOptionEvaluation };

/**
 * SS = safety stock for this supplier's lead time and variability; ROP = d·LT + SS.
 * rawQty = max(0, ceil(d·(LT + review) + SS − on hand − on order)).
 */
function planOption(
  option: ProductSupplierOption,
  reliability: SupplierReliability,
  ctx: ProductContext,
  rules: BusinessRules,
  onOrder: number,
): OptionPlan {
  const d = ctx.demand.dailyUnits;
  const leadTimeDays = effectiveLeadTimeDays(option, reliability);
  const ss = safetyStock({
    dailyUnits: d,
    dailySd: ctx.demand.dailySd,
    leadTimeDays,
    leadTimeSdDays: reliability.leadTimeSdDays,
    z: zScore(rules.serviceLevel),
  });
  const target = d * (leadTimeDays + rules.reviewPeriodDays) + ss - ctx.position.onHand - onOrder;
  return {
    leadTimeDays,
    safetyStock: ss,
    reorderPoint: reorderPoint({ dailyUnits: d, leadTimeDays, safetyStock: ss }),
    rawQty: Math.max(0, Math.ceil(target)),
  };
}

/** On hand + open POs estimated to arrive on or before `date`. */
function unitsAvailableBy(date: IsoDate, ctx: ProductContext, rules: BusinessRules): number {
  return ctx.openPOs
    .filter((po) => estimatedArrival(po, ctx, rules) <= date)
    .reduce((sum, po) => sum + po.qty, ctx.position.onHand);
}

/**
 * One supplier option before scoring. orderQty = rawQty rounded up to the MOQ (0 if nothing needed).
 * unitsShortBeforeArrival = max(0, d·LT − units available by the arrival date).
 * comparisonQty is set afterwards, once every option's orderQty is known.
 */
function draftOption(
  option: ProductSupplierOption,
  reliability: SupplierReliability,
  plan: OptionPlan,
  ctx: ProductContext,
  rules: BusinessRules,
): Omit<SupplierOptionDraft, "comparisonQty"> {
  const orderQty = plan.rawQty > 0 ? Math.max(plan.rawQty, option.moq) : 0;
  const expectedArrival = addDays(ctx.asOf, plan.leadTimeDays);
  const demandBeforeArrival = ctx.demand.dailyUnits * plan.leadTimeDays;
  const unitsShortBeforeArrival = Math.max(
    0,
    demandBeforeArrival - unitsAvailableBy(expectedArrival, ctx, rules),
  );
  return {
    supplierCode: option.supplierCode,
    unitCost: option.unitCost,
    moq: option.moq,
    leadTimeDays: option.leadTimeDays, // quoted; expectedArrival includes the average delay
    orderQty,
    orderCostUsd: orderQty * option.unitCost,
    expectedArrival,
    reliability,
    unitsShortBeforeArrival,
    revenueAtRiskUsd: unitsShortBeforeArrival * ctx.product.unitPrice,
  };
}

/** Apply every cost factor; totalCostUsd = sum of the cost lines. */
function scoreOption(
  draft: SupplierOptionDraft,
  ctx: ProductContext,
  rules: BusinessRules,
  factors: SupplierCostFactor[],
): SupplierOptionEvaluation {
  const costs = factors.map((factor) => ({
    factorKey: factor.key,
    label: factor.label,
    usd: factor.costUsd(draft, ctx, rules),
  }));
  return { ...draft, costs, totalCostUsd: costs.reduce((sum, line) => sum + line.usd, 0) };
}

/** Lowest total cost first; ties go to the earlier arrival, then the supplier code. */
function compareCandidates(a: Candidate, b: Candidate): number {
  return (
    a.evaluation.totalCostUsd - b.evaluation.totalCostUsd ||
    a.evaluation.expectedArrival.localeCompare(b.evaluation.expectedArrival) ||
    a.evaluation.supplierCode.localeCompare(b.evaluation.supplierCode)
  );
}

// ---------- Plain-language reasoning ----------

function reorderSentence(position: number, plan: OptionPlan, needsReorder: boolean, dailyUnits: number): string {
  const stock = `${formatUnits(position)} units on hand and on order`;
  const rop = formatUnits(plan.reorderPoint);
  if (needsReorder) {
    return `Reorder now: ${stock}, ${position < plan.reorderPoint ? "below" : "at"} the reorder point of ${rop}.`;
  }
  if (dailyUnits <= 0) return "Not needed: no recent demand.";
  return `Not needed yet: ${stock}, above the reorder point of ${rop}.`;
}

function quantitySentence(
  best: Candidate,
  needsReorder: boolean,
  ctx: ProductContext,
  rules: BusinessRules,
  onOrder: number,
): string {
  const { plan, evaluation: chosen } = best;
  const name = supplierName(ctx, chosen.supplierCode);
  const horizon = plan.leadTimeDays + rules.reviewPeriodDays;
  if (chosen.orderQty === 0) {
    return `No order needed from ${name}: on hand and on order already cover ${formatDayCount(horizon)} of demand plus safety stock.`;
  }

  const delay = plan.leadTimeDays - chosen.leadTimeDays;
  const leadTime =
    delay > 0
      ? `${plan.leadTimeDays}-day lead time incl. ${formatDayCount(delay)} usual delay`
      : `${plan.leadTimeDays}-day lead time`;
  const opening = needsReorder ? "Order" : "If ordered today:";
  let sentence =
    `${opening} ${formatUnits(chosen.orderQty)} units from ${name} (${formatUsd(chosen.orderCostUsd)}): ` +
    `${formatUnits(ctx.demand.dailyUnits * horizon)} units of demand over ${horizon} days ` +
    `(${leadTime} + ${rules.reviewPeriodDays}-day review) + ${formatUnits(plan.safetyStock)} safety stock ` +
    `− ${formatUnits(ctx.position.onHand)} on hand − ${formatUnits(onOrder)} on order.`;
  if (chosen.orderQty > plan.rawQty) {
    sentence += ` Rounded up from ${formatUnits(plan.rawQty)} to the minimum order of ${formatUnits(chosen.moq)}.`;
  }
  return sentence;
}

/** The dollars one cost factor assigned to an option (0 if that factor is not in use). */
function costLineUsd(option: SupplierOptionEvaluation, factorKey: string): number {
  return option.costs.find((line) => line.factorKey === factorKey)?.usd ?? 0;
}

/** e.g. "Acme Corp is $1,150 cheaper for the same quantity but arrives 58 days later, costing ~$9,800 more in lost margin." */
function tradeOffSentence(
  other: SupplierOptionEvaluation,
  chosen: SupplierOptionEvaluation,
  ctx: ProductContext,
): string {
  // Purchase costs compare on the same quantity (comparisonQty), so the difference is about price.
  const buyDiff = costLineUsd(other, purchaseCostFactor.key) - costLineUsd(chosen, purchaseCostFactor.key);
  const dayDiff = daysBetween(chosen.expectedArrival, other.expectedArrival);
  const marginDiff = costLineUsd(other, lostMarginFactor.key) - costLineUsd(chosen, lostMarginFactor.key);

  let buy = "costs the same for the same quantity";
  if (buyDiff < 0) buy = `is ${formatUsd(-buyDiff)} cheaper for the same quantity`;
  if (buyDiff > 0) buy = `costs ${formatUsd(buyDiff)} more for the same quantity`;

  let arrival = "arrives the same day";
  if (dayDiff > 0) arrival = `arrives ${formatDayCount(dayDiff)} later`;
  if (dayDiff < 0) arrival = `arrives ${formatDayCount(-dayDiff)} sooner`;

  let margin = "";
  if (marginDiff > 0) margin = `, costing ~${formatUsd(marginDiff)} more in lost margin`;
  if (marginDiff < 0) margin = `, saving only ~${formatUsd(-marginDiff)} in lost margin`;

  const joiner = buyDiff < 0 ? "but" : "and";
  return `${supplierName(ctx, other.supplierCode)} ${buy} ${joiner} ${arrival}${margin}.`;
}

function thinHistorySentence(chosen: SupplierOptionEvaluation, ctx: ProductContext): string {
  const r = chosen.reliability;
  return (
    `${supplierName(ctx, chosen.supplierCode)} has too little delivery history (${r.basedOnPOs} received POs): ` +
    `assuming ${formatPercent(r.onTimeRate)} on time with ±${formatDayCount(r.leadTimeSdDays)} lead-time variability.`
  );
}

/**
 * Reorder quantity and supplier for one product.
 * Per supplier: LT = quoted + average delay; SS = z·√(LT·σd² + d²·σLT²);
 * qty = ceil(d·(LT + review) + SS − on hand − on order), at least the MOQ (0 if nothing needed).
 * Each option is scored in dollars by the cost factors (purchase cost on a common quantity
 * + expected lost margin);
 * the lowest total wins. needsReorder = demand > 0 and on hand + on order ≤ the winner's ROP.
 */
export function recommendReorder(
  ctx: ProductContext,
  rules: BusinessRules,
  factors: SupplierCostFactor[] = SUPPLIER_FACTORS,
): ReorderRecommendation {
  const onOrder = unitsOnOrder(ctx.openPOs);
  const drafted = ctx.options.map((option) => {
    const reliability = reliabilityFor(ctx, option.supplierCode, rules);
    const plan = planOption(option, reliability, ctx, rules, onOrder);
    return { plan, draft: draftOption(option, reliability, plan, ctx, rules) };
  });
  // Every option is priced on the same quantity: the largest order among them.
  const comparisonQty = Math.max(0, ...drafted.map(({ draft }) => draft.orderQty));
  const candidates: Candidate[] = drafted
    .map(({ plan, draft }) => ({
      plan,
      evaluation: scoreOption({ ...draft, comparisonQty }, ctx, rules, factors),
    }))
    .sort(compareCandidates);

  if (candidates.length === 0) {
    return {
      sku: ctx.product.sku,
      needsReorder: false,
      safetyStock: 0,
      reorderPoint: 0,
      onOrder,
      options: [],
      chosen: null,
      reasoning: ["No supplier on file for this product."],
    };
  }

  const [best, ...others] = candidates;
  const chosen = best.evaluation;
  const d = ctx.demand.dailyUnits;
  const position = ctx.position.onHand + onOrder;
  // A product with no demand never needs a reorder, even with zero stock.
  const needsReorder = d > 0 && position <= best.plan.reorderPoint;

  const reasoning = [
    reorderSentence(position, best.plan, needsReorder, d),
    quantitySentence(best, needsReorder, ctx, rules, onOrder),
    ...others.map((other) => tradeOffSentence(other.evaluation, chosen, ctx)),
  ];
  if (chosen.reliability.isDefault) reasoning.push(thinHistorySentence(chosen, ctx));

  return {
    sku: ctx.product.sku,
    needsReorder,
    safetyStock: best.plan.safetyStock,
    reorderPoint: best.plan.reorderPoint,
    onOrder,
    options: candidates.map((candidate) => candidate.evaluation),
    chosen,
    reasoning,
  };
}
