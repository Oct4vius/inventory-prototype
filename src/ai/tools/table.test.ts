import { describe, expect, it } from "vitest";
import { AI_RULES } from "@/config/ai";
import { type Column, buildTable, joinNote, rowCapNote, yesNo } from "./table";

type Item = { id: number; name: string | null };

const COLUMNS: Column<Item>[] = [
  { key: "id", label: "ID", format: "units", value: (item) => item.id },
  { key: "name", label: "Name", format: "text", value: (item) => item.name },
];

describe("buildTable", () => {
  it("builds the headers and one row per item with every column key", () => {
    expect(
      buildTable("Items", COLUMNS, [
        { id: 1, name: "A" },
        { id: 2, name: null },
      ]),
    ).toEqual({
      title: "Items",
      columns: [
        { key: "id", label: "ID", format: "units" },
        { key: "name", label: "Name", format: "text" },
      ],
      rows: [
        { id: 1, name: "A" },
        { id: 2, name: null },
      ],
    });
  });

  it("caps the rows at the configured maximum", () => {
    const items = Array.from({ length: AI_RULES.maxToolRows + 5 }, (_, id) => ({
      id,
      name: null,
    }));
    const table = buildTable("Items", COLUMNS, items);
    expect(table.rows).toHaveLength(AI_RULES.maxToolRows);
    expect(table.rows[0]).toEqual({ id: 0, name: null });
  });
});

describe("note helpers", () => {
  it("mentions the cap only when a list is longer than it", () => {
    expect(rowCapNote(AI_RULES.maxToolRows, "rows")).toBeNull();
    expect(rowCapNote(AI_RULES.maxToolRows + 1, "rows")).toBe(
      `Showing the first ${AI_RULES.maxToolRows} of ${AI_RULES.maxToolRows + 1} rows.`,
    );
  });

  it("joins the sentences that are set", () => {
    expect(joinNote("One.", null, false, undefined, "Two.")).toBe("One. Two.");
    expect(joinNote(null, false)).toBeUndefined();
  });

  it("writes booleans as Yes/No", () => {
    expect([yesNo(true), yesNo(false)]).toEqual(["Yes", "No"]);
  });
});
