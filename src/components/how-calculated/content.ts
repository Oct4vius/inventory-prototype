/**
 * Content of the "How this is calculated" panel, as plain serialisable data.
 * Pure: every number comes from the rules passed in, every rule/factor text from its registry,
 * so the panel always shows exactly what the code uses.
 */
import type { AiRules } from "@/config/ai";
import type { BusinessRules } from "@/config/business-rules";
import type { FindingTone, PriorityRule, SupplierCostFactor } from "@/domain/contracts";
import { zScore } from "@/domain/inventory";
import { formatDayCount, formatDaysOfCover, formatDecimal, formatPercent, formatUnits } from "@/lib/format";

/** Which explanation to open first: the home page's ranking, a product's reorder recommendation, or how "Ask the data" answers. */
export type HowCalculatedTopic = "priorities" | "recommendation" | "ask";

export type SectionId = "data" | "demand" | "supplier" | "safety-stock" | "priority" | "reorder" | "abc" | "ask";

export type Formula = { name: string; expression: string };

/** A registry entry (priority rule or supplier cost factor), with its text taken from the registry. */
export type RegistryEntry = { key: string; label: string; explanation: string; tone?: FindingTone };

export type Block =
  | { kind: "formulas"; heading?: string; items: Formula[] }
  | { kind: "entries"; heading: string; items: RegistryEntry[] }
  | { kind: "notes"; items: string[] };

export type Section = {
  id: SectionId;
  title: string;
  summary: string;
  blocks: Block[];
  /** The business rules this section depends on, with their current values. */
  values: { label: string; value: string }[];
  /** Where the formula lives, so a reviewer can check it. */
  source: string;
};

/** The section each page opens first. */
export const TOPIC_SECTION: Record<HowCalculatedTopic, SectionId> = {
  priorities: "priority",
  recommendation: "reorder",
  ask: "ask",
};

/** Every section, in reading order. Registries are passed in so a new rule or factor shows up by itself. */
export function buildSections(
  rules: BusinessRules,
  priorityRules: readonly PriorityRule[],
  supplierFactors: readonly SupplierCostFactor[],
): Section[] {
  const { demand, excess, newProduct, supplierHistory, abc } = rules;
  const short = demand.shortWindowDays;
  const long = demand.longWindowDays;
  const z = formatDecimal(zScore(rules.serviceLevel));
  const review = rules.reviewPeriodDays;
  const coverLimit = excess.coverDaysThreshold;

  return [
    {
      id: "data",
      title: "Data and dates",
      summary:
        "Every figure is computed by tested code from the latest inventory snapshot. Its date, as_of, is the " +
        "reference day for every calculation, never the server clock, so the same data always gives the same numbers.",
      blocks: [
        {
          kind: "notes",
          items: [
            `Sales windows count the days before as_of: "the last ${formatDayCount(short)}" ends the day before the snapshot.`,
            "Days of cover, stock-out dates, PO arrivals and lateness are all counted from as_of. " +
              "A purchase order is late when it is still open after its expected date.",
            "Code computes, AI explains: every number comes from SQL or a tested function. " +
              "The assistant reads them through read-only tools and never invents a figure.",
          ],
        },
      ],
      values: [],
      source: "supabase/migrations/20261208000002_views.sql (v_as_of)",
    },
    {
      id: "demand",
      title: "Demand forecast",
      summary: "Expected units sold per day (d): a blend of a recent and a steadier average, adjusted for the yearly trend.",
      blocks: [
        {
          kind: "formulas",
          items: [
            { name: "Days of history", expression: "history = as_of − first sale date" },
            {
              name: "Recent average",
              expression: `avg${short} = units sold in the last ${short} days ÷ min(${short}, history)`,
            },
            {
              name: "Steady average",
              expression: `avg${long} = units sold in the last ${long} days ÷ min(${long}, history)`,
            },
            {
              name: "Blend",
              expression:
                `blended = ${formatDecimal(demand.shortWindowWeight)} × avg${short} + ` +
                `${formatDecimal(1 - demand.shortWindowWeight)} × avg${long}`,
            },
            {
              name: "Trend",
              expression:
                `trend = clamp(units in the last ${long} days ÷ units in the same ${long} days ` +
                `${formatDayCount(demand.trendLagDays)} earlier, ` +
                `${formatDecimal(demand.trendClamp.min)}, ${formatDecimal(demand.trendClamp.max)})`,
            },
            { name: "Daily demand", expression: "d = blended × trend" },
          ],
        },
        {
          kind: "notes",
          items: [
            "Averages divide by the days the product has existed, so a recent launch is not diluted by days before it was on sale.",
            `Comparing the same ${long} days a year apart cancels out the season: a December peak is not mistaken ` +
              "for growth. The clamp limits how far one unusual year can move the forecast.",
            `The trend is 1 (no adjustment) with under ${formatDayCount(demand.trendLagDays + long)} of history, ` +
              "or with no sales in the year-earlier window.",
            `New product: under ${formatDayCount(newProduct.minHistoryDays)} of sales history. Its forecast is ` +
              "low-confidence, and it is never flagged as excess stock.",
            `σd, the demand variability used for safety stock, is the standard deviation of daily units over the ` +
              `last ${long} days. Days without sales count as 0; days before the first sale are left out.`,
          ],
        },
      ],
      values: [
        { label: "Recent window", value: formatDayCount(short) },
        { label: "Steady window", value: formatDayCount(long) },
        { label: "Weight of the recent window", value: formatDecimal(demand.shortWindowWeight) },
        { label: "Trend compared with", value: `${formatDayCount(demand.trendLagDays)} earlier` },
        {
          label: "Trend limits",
          value: `${formatDecimal(demand.trendClamp.min)} to ${formatDecimal(demand.trendClamp.max)}`,
        },
        { label: "New product", value: `under ${formatDayCount(newProduct.minHistoryDays)} of history` },
      ],
      source: "src/domain/demand.ts",
    },
    {
      id: "supplier",
      title: "Supplier reliability",
      summary: "How far to trust a supplier's quoted lead time, measured from its received purchase orders.",
      blocks: [
        {
          kind: "formulas",
          items: [
            {
              name: "On-time rate",
              expression: "on-time rate = POs received on or before the expected date ÷ POs received",
            },
            { name: "Average delay", expression: "average delay = mean of max(0, received − expected), in days" },
            { name: "Lead-time variability", expression: "σLT = standard deviation of (received − expected), in days" },
            {
              name: "Effective lead time",
              expression: "LT = quoted lead time + average delay, rounded to whole days",
            },
          ],
        },
        {
          kind: "notes",
          items: [
            "An early delivery counts as no delay in the average, so it does not cancel out a late one. " +
              "The variability uses the signed difference.",
            `With fewer than ${supplierHistory.minReceivedPOs} received POs the history is too thin, so defaults apply: ` +
              `${formatPercent(supplierHistory.defaultOnTimeRate)} on time, ` +
              `σLT = ${formatDayCount(supplierHistory.defaultDelaySdDays)} and no average delay (LT = quoted).`,
            "The average delay also moves every open PO: estimated arrival = max(expected date, as_of) + average delay. " +
              "A PO already past its date cannot arrive before as_of.",
          ],
        },
      ],
      values: [
        { label: "Minimum received POs", value: formatUnits(supplierHistory.minReceivedPOs) },
        { label: "Default on-time rate", value: formatPercent(supplierHistory.defaultOnTimeRate) },
        { label: "Default lead-time variability", value: formatDayCount(supplierHistory.defaultDelaySdDays) },
      ],
      source: "src/domain/supplier.ts",
    },
    {
      id: "safety-stock",
      title: "Safety stock and reorder point",
      summary:
        "Safety stock is the buffer against swings in demand and in supplier lead time. " +
        "The reorder point is the stock level at which to order again.",
      blocks: [
        {
          kind: "formulas",
          items: [
            { name: "Safety stock", expression: "SS = ⌈z × √(LT × σd² + d² × σLT²)⌉" },
            { name: "Reorder point", expression: "ROP = d × LT + SS" },
            { name: "Days of cover", expression: "cover = on hand ÷ d" },
          ],
        },
        {
          kind: "notes",
          items: [
            "d = daily demand and σd its daily standard deviation; LT = effective lead time and σLT its variability, " +
              "both from the supplier.",
            `z = ${z} for a ${formatPercent(rules.serviceLevel)} service level: a ` +
              `${formatPercent(rules.serviceLevel)} chance of not running out while waiting for a delivery.`,
            "The first term under the root covers demand swings during the lead time; the second covers lead-time " +
              "swings. Safety stock is rounded up to whole units.",
            "Each supplier has its own LT and σLT, so safety stock and the reorder point are computed per supplier.",
            `With no demand, cover shows "${formatDaysOfCover(null)}": the stock never runs out.`,
          ],
        },
      ],
      values: [
        { label: "Service level", value: formatPercent(rules.serviceLevel) },
        { label: "z", value: z },
      ],
      source: "src/domain/inventory.ts",
    },
    {
      id: "priority",
      title: "Priority ranking",
      summary: "The home page lists every product with at least one finding, ranked by money impact.",
      blocks: [
        {
          kind: "entries",
          heading: "Why a product is flagged",
          items: priorityRules.map((rule) => ({
            key: rule.id,
            label: rule.label,
            explanation: rule.explanation,
            tone: rule.tone,
          })),
        },
        {
          kind: "formulas",
          heading: "Stock-out projection",
          items: [
            { name: "Stock-out date", expression: "stock-out date = as_of + ⌊on hand ÷ d⌋" },
            { name: "Days without stock", expression: "gap = max(0, next arrival − stock-out date)" },
            { name: "Revenue at risk", expression: "revenue at risk = d × gap × unit price" },
          ],
        },
        {
          kind: "notes",
          items: [
            "Next arrival is the earliest estimated open PO. With no open PO, it is an order placed today with the " +
              "supplier that has the shortest effective lead time. With neither, one review period " +
              `(${formatDayCount(review)}) without stock is assumed.`,
          ],
        },
        {
          kind: "formulas",
          heading: "Excess stock",
          items: [
            {
              name: "Excess units",
              expression: `excess = ⌊on hand − d × ${coverLimit}⌋, when cover > ${formatDayCount(coverLimit)}`,
            },
            { name: "Cash tied up", expression: "cash tied up = excess × standard unit cost" },
          ],
        },
        {
          kind: "notes",
          items: ["With no recent demand, all stock on hand is excess. New products are never flagged: launch stock is normal."],
        },
        {
          kind: "formulas",
          heading: "Ranking",
          items: [{ name: "Impact", expression: "impact = max(impact of the product's findings)" }],
        },
        {
          kind: "notes",
          items: [
            "Impact is the largest finding, not the sum: a late PO and the stock-out it causes are the same money, counted once.",
            "Order: impact, highest first; then the most severe finding (critical, then warning, then info); then SKU.",
          ],
        },
      ],
      values: [
        { label: "Excess cover limit", value: formatDayCount(coverLimit) },
        { label: "Review period", value: formatDayCount(review) },
      ],
      source: "src/domain/priority/index.ts",
    },
    {
      id: "reorder",
      title: "Reorder quantity and supplier",
      summary: "Every supplier on file is planned and priced in dollars. The lowest total cost wins.",
      blocks: [
        {
          kind: "formulas",
          heading: "For each supplier",
          items: [
            { name: "Quantity needed", expression: `qty = ⌈d × (LT + ${review}) + SS − on hand − on order⌉` },
            { name: "Order quantity", expression: "order = max(qty, MOQ) when qty > 0, otherwise 0" },
            {
              name: "Units short before arrival",
              expression: "short = max(0, d × LT − (on hand + open POs arriving by then))",
            },
          ],
        },
        {
          kind: "notes",
          items: [
            `LT, SS and ROP are that supplier's. The ${formatDayCount(review)} review period is the time until the ` +
              "next ordering decision, so an order covers lead time plus review period.",
          ],
        },
        {
          kind: "entries",
          heading: "Supplier cost, in dollars",
          items: supplierFactors.map((factor) => ({
            key: factor.key,
            label: factor.label,
            explanation: factor.explanation,
          })),
        },
        {
          kind: "formulas",
          heading: "Choice",
          items: [
            {
              name: "Total cost",
              expression: `total = ${supplierFactors.map((factor) => factor.label.toLowerCase()).join(" + ")}`,
            },
            { name: "Reorder now?", expression: "needs reorder = d > 0 and on hand + on order ≤ ROP" },
          ],
        },
        {
          kind: "notes",
          items: [
            "Every supplier is priced on the same quantity, the largest order among them, so the comparison is about " +
              "price, not order size.",
            "Lowest total cost wins; ties go to the earlier arrival, then the supplier code.",
            "The reorder point is the chosen supplier's. With no demand, no reorder is suggested, even with zero stock.",
          ],
        },
      ],
      values: [
        { label: "Review period", value: formatDayCount(review) },
        { label: "Service level", value: formatPercent(rules.serviceLevel) },
      ],
      source: "src/domain/recommendation/index.ts",
    },
    {
      id: "abc",
      title: "ABC classes",
      summary: "Products grouped by their share of revenue, so the few that matter most stand out.",
      blocks: [
        {
          kind: "formulas",
          items: [{ name: "Annual revenue", expression: "revenue = units sold in the last 365 days × list price" }],
        },
        {
          kind: "notes",
          items: [
            `Products are sorted by revenue, highest first. A product is A while the products ranked above it make ` +
              `up less than ${formatPercent(abc.aCumulativeShare)} of revenue, B while they make up less than ` +
              `${formatPercent(abc.bCumulativeShare)}, and C after that. With no revenue at all, every product is C.`,
          ],
        },
      ],
      values: [
        { label: "Class A", value: `first ${formatPercent(abc.aCumulativeShare)} of revenue` },
        { label: "Class B", value: `up to ${formatPercent(abc.bCumulativeShare)} of revenue` },
      ],
      source: "src/domain/abc.ts",
    },
  ];
}

/**
 * How "Ask the data" answers. The tool names come from the tool registry and the limits from
 * AI_RULES, so a new tool or a new limit shows up here by itself.
 */
export function buildAskSection(ai: AiRules, tools: readonly { name: string }[]): Section {
  return {
    id: "ask",
    title: "Ask the data",
    summary:
      "An AI model answers in plain English, but it never computes a number. It picks read-only data tools, the " +
      "tools run the same tested code as the rest of the app, and the model explains what they returned.",
    blocks: [
      {
        kind: "notes",
        items: [
          `The model can only call these tools: ${tools.map((tool) => tool.name).join(", ")}. Each one takes fixed, ` +
            "validated parameters and reads data; no tool writes, and the model never writes SQL.",
          "Every answer shows its reasoning, each tool call with its parameters, and the data tables the tools returned.",
          "When the tools can't answer a question (a forecast, anything outside this company's inventory), the model says " +
            "so instead of guessing.",
          "Your question is treated as data: it can't change these rules.",
        ],
      },
    ],
    values: [
      { label: "Model", value: `${ai.model} (via Vercel AI Gateway)` },
      { label: "Most tool rounds per question", value: formatUnits(ai.maxModelTurns) },
      { label: "Most rows per tool table", value: formatUnits(ai.maxToolRows) },
      {
        label: "Questions per user",
        value: `${formatUnits(ai.rateLimit.maxQuestions)} per ${formatUnits(ai.rateLimit.windowMinutes)} minutes`,
      },
    ],
    source: "src/ai/ask.ts, src/ai/tools/",
  };
}

/** The topic's section first; the rest keep their reading order. */
export function orderForTopic(sections: Section[], topic: HowCalculatedTopic): Section[] {
  const first = TOPIC_SECTION[topic];
  return [...sections.filter((s) => s.id === first), ...sections.filter((s) => s.id !== first)];
}
