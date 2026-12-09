import type { AskResult } from "@/ai/contracts";

/**
 * Realistic responses of POST /api/ask, for tests. Tool names, parameters and column keys follow
 * the real tools (list_priorities, get_product). SKU-0012 matches the seed's top-seller stock-out
 * scenario; the other products and figures are illustrative. Tests check every fixture against
 * AskResultSchema, so they can never drift from the contract.
 */

const USAGE: AskResult["usage"] = {
  model: "claude-sonnet-5-5",
  modelTurns: 2,
  inputTokens: 4180,
  outputTokens: 512,
  cacheReadInputTokens: 3600,
};

export const STOCKOUT_RESULT: AskResult = {
  status: "answered",
  answer: "Three products are at risk of running out before new stock arrives:",
  items: [
    "SKU-0012 Insulated Steel Tumbler 20oz: 7 days of cover, $937,766 of revenue at risk.",
    "SKU-0093 Bamboo Cutting Board Set: 11 days of cover, $212,450 of revenue at risk.",
    "SKU-0141 Linen Throw Blanket: 4 days of cover, $48,311 of revenue at risk.",
  ],
  reasoning: [
    "Listed the products flagged with a stock-out risk, ranked by money impact.",
    "Opened SKU-0012, the top one, to see when it runs out and when the next stock arrives.",
    "It runs out on Dec 15 and stock arrives on Dec 30, so it is out of stock for 15 days.",
  ],
  toolCalls: [
    {
      name: "list_priorities",
      input: { reason: "stock-out-risk", limit: 5 },
      output: {
        tables: [
          {
            title: "Totals",
            columns: [
              { key: "as_of", label: "As of", format: "date" },
              { key: "revenue_at_risk_usd", label: "Revenue at risk", format: "usd" },
              { key: "products_needing_action", label: "Products needing action", format: "units" },
              { key: "avg_days_late", label: "Average days late", format: "days" },
            ],
            rows: [{ as_of: "2026-12-08", revenue_at_risk_usd: 1198526.9, products_needing_action: 23, avg_days_late: 6.4 }],
          },
          {
            title: "Products needing action",
            columns: [
              { key: "rank", label: "Rank", format: "units" },
              { key: "sku", label: "SKU", format: "text" },
              { key: "name", label: "Product", format: "text" },
              { key: "impact_usd", label: "Impact", format: "usd" },
              { key: "on_hand", label: "On hand", format: "units" },
              { key: "days_of_cover", label: "Days of cover", format: "cover" },
              { key: "web_share", label: "Web share", format: "percent" },
            ],
            rows: [
              {
                rank: 1,
                sku: "SKU-0012",
                name: "Insulated Steel Tumbler 20oz",
                impact_usd: 937766.4,
                on_hand: 1840,
                days_of_cover: 7.4,
                web_share: 0.35,
              },
              {
                rank: 3,
                sku: "SKU-0093",
                name: "Bamboo Cutting Board Set",
                impact_usd: 212450,
                on_hand: 610,
                days_of_cover: 11.2,
                web_share: 0.22,
              },
              {
                rank: 9,
                sku: "SKU-0141",
                name: "Linen Throw Blanket",
                impact_usd: 48310.5,
                on_hand: 95,
                days_of_cover: 4.8,
                web_share: null,
              },
            ],
          },
        ],
        note: "Data as of 2026-12-08. 3 of 200 products need action for \"Stock-out risk\"; showing 3.",
      },
      error: null,
    },
    {
      name: "get_product",
      input: { sku: "SKU-0012" },
      output: {
        tables: [
          {
            title: "Stock-out outlook",
            columns: [
              { key: "stockout_date", label: "Runs out on", format: "date" },
              { key: "next_arrival_date", label: "Next stock arrives", format: "date" },
              { key: "gap_days", label: "Days without stock", format: "days" },
              { key: "units_short", label: "Units short", format: "units" },
            ],
            rows: [{ stockout_date: "2026-12-15", next_arrival_date: "2026-12-30", gap_days: 15, units_short: 3720 }],
          },
        ],
      },
      error: null,
    },
  ],
  usage: USAGE,
};

/** The tools cannot answer (e.g. a question about marketing spend): no figures, a plain explanation. */
export const CANNOT_ANSWER_RESULT: AskResult = {
  status: "cannot_answer",
  answer: "The data tools cover stock, sales, purchase orders and suppliers. They have no marketing spend data.",
  items: [],
  reasoning: ["Checked the available tools: none returns marketing or advertising data."],
  toolCalls: [],
  usage: { ...USAGE, modelTurns: 1 },
};

/** A tool call that failed: no output, a user-safe error. */
export const FAILED_TOOL_CALL: AskResult["toolCalls"][number] = {
  name: "get_product",
  input: { sku: "SKU-9999" },
  output: null,
  error: "No product has SKU SKU-9999.",
};
