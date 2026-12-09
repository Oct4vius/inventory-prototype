import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NavLinks } from "./main-nav";

/** The label of the link marked as the current page, or null. */
function current(pathname?: string): string | null {
  const html = renderToStaticMarkup(createElement(NavLinks, { pathname }));
  return html.match(/aria-current="page"[^>]*>([^<]+)</)?.[1] ?? null;
}

describe("NavLinks", () => {
  it("marks the page the user is on", () => {
    expect(current("/")).toBe("Priorities");
    expect(current("/ask")).toBe("Ask the data");
  });

  it("keeps Priorities marked on a product page, which is opened from it", () => {
    expect(current("/products/SKU-0093")).toBe("Priorities");
  });

  it("marks nothing before the URL is known", () => {
    expect(current()).toBeNull();
  });
});
