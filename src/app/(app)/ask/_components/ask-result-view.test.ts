import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AskResultView } from "./ask-result-view";
import {
  CANNOT_ANSWER_RESULT,
  FAILED_TOOL_CALL,
  STOCKOUT_RESULT,
} from "./fixtures";

/** Server-renders the result view with a fixture: checks what reaches the screen, not the styling. */
function render(
  result: typeof STOCKOUT_RESULT,
  question = "Which products will run out before their next delivery?",
) {
  return renderToStaticMarkup(
    createElement(AskResultView, { question, result }),
  );
}

describe("AskResultView", () => {
  it("shows the question, the answer and the numbered reasoning", () => {
    const html = render(STOCKOUT_RESULT);
    expect(html).toContain(
      "Which products will run out before their next delivery?",
    );
    expect(html).toContain(STOCKOUT_RESULT.answer);
    expect(html).toContain("How the answer was reached");
    expect(html).toContain(STOCKOUT_RESULT.reasoning[2]);
  });

  it("numbers a list answer under its lead-in, and shows no list when there is none", () => {
    const html = render(STOCKOUT_RESULT);
    STOCKOUT_RESULT.items.forEach((item, index) =>
      expect(html).toContain(
        `${index + 1}.</span><span class="text-pretty">${item}`,
      ),
    );
    expect(render({ ...STOCKOUT_RESULT, items: [] })).not.toContain(
      "1.</span>",
    );
  });

  it("lists every tool call with a readable name and its parameters", () => {
    const html = render(STOCKOUT_RESULT);
    expect(html).toContain("List priorities");
    expect(html).toContain("list_priorities");
    expect(html).toMatch(/reason:<\/span><span[^>]*>stock-out-risk/);
    expect(html).toMatch(/limit:<\/span><span[^>]*>5/);
    expect(html).toContain("Get product");
    expect(html).toContain("2 tables, 4 rows");
    expect(html).toContain("1 table, 1 row");
  });

  it("formats every cell through formatCell and right-aligns figures", () => {
    const html = render(STOCKOUT_RESULT);
    // usd, units, cover (7.4 -> 7 days), date, percent, null -> dash, days (6.4 -> 6 days, 15 days).
    for (const text of [
      "$937,766",
      "1,840",
      ">7 days<",
      "Dec 30, 2026",
      "35%",
      ">—<",
      ">6 days<",
      ">15 days<",
    ]) {
      expect(html).toContain(text);
    }
    expect(html).toContain("Data as of 2026-12-08.");
    expect(html).toMatch(/text-right[^>]*>Impact/);
  });

  it("links rows that name a product to the product page", () => {
    expect(render(STOCKOUT_RESULT)).toContain('href="/products/SKU-0012"');
  });

  it("opens the first tool call only", () => {
    const html = render(STOCKOUT_RESULT);
    expect(html.match(/<details[^>]*\sopen/g)).toHaveLength(1);
  });

  it("shows cannot_answer as a neutral notice, not an answer", () => {
    const html = render(CANNOT_ANSWER_RESULT, "What did we spend on ads?");
    expect(html).toContain("The data tools can&#x27;t answer this");
    expect(html).not.toContain(">Answer<");
    expect(html).toContain("No data tool was called");
  });

  it("shows a failed tool call with its error", () => {
    const html = render({
      ...CANNOT_ANSWER_RESULT,
      toolCalls: [FAILED_TOOL_CALL],
    });
    expect(html).toContain("Failed");
    expect(html).toContain("No product has SKU SKU-9999.");
  });
});
