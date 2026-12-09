import { describe, expect, it } from "vitest";

import type { ListDefinition } from "../src/lists/listDefinition";
import { activeFilters, queryFromUrl, queryToUrl } from "../src/lists/listQuery";
import { useSavedViews } from "../src/lists/savedViews";

const definition: ListDefinition<{ id: number }> = {
  id: "test.dates",
  columns: [{ key: "id", label: "Id" }],
  filters: [{ key: "created", label: "Created", kind: "date-range" }],
  rowId: (row) => String(row.id),
};

const memory = (): { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void } => {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};

describe("date-range filter", () => {
  it("round-trips a relative token through the URL", () => {
    const query = queryFromUrl(definition, { "f.created": "last-7d" });
    expect(query.filters.created).toEqual(["last-7d"]);
    expect(queryToUrl(definition, query)).toEqual({ "f.created": "last-7d" });
  });

  it("round-trips an explicit range", () => {
    const query = queryFromUrl(definition, { "f.created": "2024-01-01..2024-01-31" });
    expect(queryToUrl(definition, query)["f.created"]).toBe("2024-01-01..2024-01-31");
  });

  it("drops a hand-edited token that is not a date range", () => {
    expect(queryFromUrl(definition, { "f.created": "last-0d" }).filters).toEqual({});
    expect(queryFromUrl(definition, { "f.created": "yesterday-ish" }).filters).toEqual({});
  });

  it("shows the token as the chip text", () => {
    const query = queryFromUrl(definition, { "f.created": "this-month" });
    expect(activeFilters(definition, query)).toEqual([{ key: "created", label: "Created", text: "this-month" }]);
  });

  it("saves through a custom store", () => {
    const written: Record<string, unknown> = {};
    const views = useSavedViews(definition.id, {
      read: () => [],
      write: (id, list) => {
        written[id] = list;
      },
    });
    views.save("Recent", queryFromUrl(definition, { "f.created": "last-7d" }));
    expect(JSON.stringify(written[definition.id])).toContain("last-7d");
  });

  it("keeps the token, not dates, in a saved view", () => {
    const storage = memory();
    const views = useSavedViews(definition.id, storage);
    views.save("Recent", queryFromUrl(definition, { "f.created": "last-7d" }));
    const again = useSavedViews(definition.id, storage);
    expect(again.query("Recent")?.filters.created).toEqual(["last-7d"]);
  });
});
