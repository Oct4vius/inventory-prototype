import type { AskResult } from "@/ai/contracts";

/**
 * Realistic responses of POST /api/ask, for tests (and for trying the screen without the model).
 * Figures match the seed's stock-out scenario; tests check them against AskResultSchema so they
 * can never drift from the contract.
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
  answer:
    "Three products will run out before their next delivery. The biggest is the Insulated Steel Tumbler 20oz (SKU-0012): 7 days of cover left and $937,766 of revenue at risk.",
  reasoning: [
    "Listed the products flagged with a stock-out risk, ranked by revenue at risk.",
    "Compared each product's days of cover with the expected arrival of its next purchase order.",
    "SKU-0012 has the most revenue at risk, so it leads the answer.",
  ],
  toolCalls: [
    {
      name: "list_priorities",
      input: { reason: "stock-out-risk", limit: 5 },
      output: {
        tables: [
          {
            title: "Products at risk of running out",
            columns: [
              { key: "sku", label: "SKU", format: "text" },
              { key: "name", label: "Product", format: "text" },
              { key: "revenue_at_risk", label: "Revenue at risk", format: "usd" },
              { key: "on_hand", label: "On hand", format: "units" },
              { key: "days_of_cover", label: "Days of cover", format: "days" },
              { key: "next_arrival", label: "Next arrival", format: "date" },
              { key: "web_share", label: "Web share", format: "percent" },
            ],
            rows: [
              {
                sku: "SKU-0012",
                name: "Insulated Steel Tumbler 20oz",
                revenue_at_risk: 937766.4,
                on_hand: 1840,
                days_of_cover: 7.4,
                next_arrival: "2026-12-30",
                web_share: 0.35,
              },
              {
                sku: "SKU-0093",
                name: "Bamboo Cutting Board Set",
                revenue_at_risk: 212450,
                on_hand: 610,
                days_of_cover: 11.2,
                next_arrival: "2026-12-28",
                web_share: 0.22,
              },
              {
                sku: "SKU-0141",
                name: "Linen Throw Blanket",
                revenue_at_risk: 48310.5,
                on_hand: 95,
                days_of_cover: 4.8,
                next_arrival: null,
                web_share: 0.41,
              },
            ],
          },
        ],
        note: "Data as of Dec 8, 2026.",
      },
      error: null,
    },
    {
      name: "get_product_detail",
      input: { sku: "SKU-0012" },
      output: {
        tables: [
          {
            title: "Open purchase orders for SKU-0012",
            columns: [
              { key: "po_number", label: "PO", format: "text" },
              { key: "supplier", label: "Supplier", format: "text" },
              { key: "quantity", label: "Quantity", format: "units" },
              { key: "expected_arrival", label: "Expected arrival", format: "date" },
            ],
            rows: [{ po_number: "PO-2291", supplier: "Pacific Drinkware Co.", quantity: 6000, expected_arrival: "2026-12-30" }],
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
  reasoning: ["Checked the available tools: none returns marketing or advertising data."],
  toolCalls: [],
  usage: { ...USAGE, modelTurns: 1 },
};

/** A tool call that failed: no output, a user-safe error. */
export const FAILED_TOOL_CALL: AskResult["toolCalls"][number] = {
  name: "get_product_detail",
  input: { sku: "SKU-9999" },
  output: null,
  error: "No product has SKU SKU-9999.",
};
