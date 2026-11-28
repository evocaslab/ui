import { flushPromises, mount } from "@vue/test-utils";
import fc from "fast-check";
import { defineComponent, h, ref } from "vue";
import { createMemoryHistory, createRouter, type LocationQuery } from "vue-router";
import { describe, expect, it } from "vitest";

import { useList, useUrlState, type List } from "../src";
import { toCsv } from "../src/lists/csv";
import { facetCounts } from "../src/lists/facets";
import { defineList } from "../src/lists/listDefinition";
import { cleanQuery, emptyQuery, queryFromUrl, queryToUrl } from "../src/lists/listQuery";
import { pageCount, pageOffset } from "../src/lists/paging";
import { isDateRangeToken, resolveDateRange, type WeekStart } from "../src/lists/relativeDates";

// Property tests (fast-check): rules that must hold for any input, where the example tests pin chosen cases.

const day = fc
  .date({ min: new Date("1900-01-01T00:00:00Z"), max: new Date("2100-12-31T00:00:00Z"), noInvalidDate: true })
  .map((date) => date.toISOString().slice(0, 10));
const weekStart = fc.constantFrom<WeekStart>(0, 1);
const relativeToken = fc.oneof(
  fc.constantFrom("today", "yesterday", "this-week", "prev-week", "this-month", "prev-month", "this-year"),
  fc.integer({ min: 1, max: 3660 }).map((days) => `last-${days}d`),
);

describe("resolveDateRange properties", () => {
  it("never throws on any string and returns undefined or an ordered range", () => {
    fc.assert(
      fc.property(fc.string(), fc.string(), (token, today) => {
        const range = resolveDateRange(token, { today });
        if (range !== undefined) expect(range.from <= range.to).toBe(true);
      }),
    );
  });

  it("orders every relative token's range and resolves it for any real day", () => {
    fc.assert(
      fc.property(relativeToken, day, weekStart, (token, today, start) => {
        const range = resolveDateRange(token, { today, weekStart: start });
        expect(range).toBeDefined();
        expect(range!.from <= range!.to).toBe(true);
      }),
    );
  });

  it("keeps today inside this-week, this-month and this-year", () => {
    fc.assert(
      fc.property(fc.constantFrom("this-week", "this-month", "this-year"), day, weekStart, (token, today, start) => {
        const range = resolveDateRange(token, { today, weekStart: start })!;
        expect(range.from <= today && today <= range.to).toBe(true);
      }),
    );
  });

  it("ends last-Nd today and keeps an explicit ordered range as given", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 3660 }), day, (days, today) => {
        expect(resolveDateRange(`last-${days}d`, { today })!.to).toBe(today);
      }),
    );
    fc.assert(
      fc.property(day, day, (a, b) => {
        const [from, to] = a <= b ? [a, b] : [b, a];
        expect(resolveDateRange(`${from}..${to}`, { today: "2024-06-15" })).toEqual({ from, to });
      }),
    );
  });

  it("agrees with isDateRangeToken", () => {
    fc.assert(
      fc.property(fc.string(), (token) => {
        expect(isDateRangeToken(token)).toBe(resolveDateRange(token, { today: "2000-01-01" }) !== undefined);
      }),
    );
  });
});

describe("paging properties", () => {
  const rows = fc.integer({ min: 0, max: 1_000_000 });
  const size = fc.integer({ min: 1, max: 500 });

  it("has at least one page, and every row falls on a page that exists", () => {
    fc.assert(
      fc.property(rows, size, (total, pageSize) => {
        const pages = pageCount(total, pageSize);
        expect(pages).toBeGreaterThanOrEqual(1);
        expect(pageSize * pages).toBeGreaterThanOrEqual(total);
        if (pages > 1) expect(pageSize * (pages - 1)).toBeLessThan(total);
      }),
    );
  });

  it("starts each page right after the previous one", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 10_000 }), size, (page, pageSize) => {
        expect(pageOffset(page, pageSize)).toBe(pageSize * (page - 1));
        expect(pageOffset(page + 1, pageSize) - pageOffset(page, pageSize)).toBe(pageSize);
      }),
    );
  });
});

const definition = defineList<{ id: string }>({
  id: "test.props",
  columns: [
    { key: "name", label: "Name", sortable: true },
    { key: "age", label: "Age", sortable: true },
    { key: "note", label: "Note" },
  ],
  filters: [
    { key: "status", label: "Status", kind: "multi", options: [{ value: "open", label: "Open" }, { value: "closed", label: "Closed" }] },
    { key: "created", label: "Created", kind: "date-range" },
    { key: "text", label: "Text", kind: "text" },
  ],
  rowId: (row) => row.id,
  defaultSort: { key: "name", direction: "asc" },
});

const urlValue = fc.oneof(fc.string(), fc.array(fc.string(), { maxLength: 3 }), fc.constant(null), fc.constant(undefined));
const hostileUrl = fc.dictionary(
  fc.oneof(fc.constantFrom("page", "q", "sort", "f.status", "f.created", "f.text"), fc.string()),
  urlValue,
);
const validQuery = fc.record({
  page: fc.integer({ min: 1, max: 10_000 }),
  q: fc.string().filter((text) => text !== ""),
  sort: fc.option(
    fc.record({ key: fc.constantFrom("name", "age"), direction: fc.constantFrom("asc" as const, "desc" as const) }),
    { nil: null },
  ),
  filters: fc.record(
    {
      status: fc.subarray(["open", "closed"], { minLength: 1 }),
      created: relativeToken.map((token) => [token]),
      text: fc.string({ minLength: 1 }).filter((text) => !text.includes(",")).map((text) => [text]),
    },
    { requiredKeys: [] },
  ),
});

describe("queryFromUrl and queryToUrl properties", () => {
  it("never throws on a hand-edited URL and always yields a usable query", () => {
    fc.assert(
      fc.property(hostileUrl, (url) => {
        const query = queryFromUrl(definition, url as never);
        expect(Number.isInteger(query.page) && query.page >= 1).toBe(true);
        for (const values of Object.values(query.filters)) expect(values.length).toBeGreaterThan(0);
        if (query.sort !== null) expect(["name", "age"]).toContain(query.sort.key);
        for (const value of query.filters.status ?? []) expect(["open", "closed"]).toContain(value);
        for (const value of query.filters.created ?? []) expect(isDateRangeToken(value)).toBe(true);
      }),
    );
  });

  it("is stable: parsing what it wrote gives the same query, and writing that gives the same URL", () => {
    fc.assert(
      fc.property(hostileUrl, (url) => {
        const query = queryFromUrl(definition, url as never);
        const written = queryToUrl(definition, query);
        expect(queryFromUrl(definition, written)).toEqual(query);
        expect(queryToUrl(definition, queryFromUrl(definition, written))).toEqual(written);
      }),
    );
  });

  it("round-trips any valid query through the URL", () => {
    fc.assert(
      fc.property(validQuery, (query) => {
        expect(queryFromUrl(definition, queryToUrl(definition, query))).toEqual(query);
      }),
    );
  });

  it("writes nothing for the starting query", () => {
    expect(queryToUrl(definition, emptyQuery(definition))).toEqual({});
  });
});

describe("cleanQuery properties", () => {
  const anyQuery = fc.record({
    page: fc.integer({ min: 1, max: 100 }),
    q: fc.string(),
    sort: fc.constant(null),
    filters: fc.dictionary(fc.constantFrom("status", "created", "text", "ghost"), fc.array(fc.string(), { maxLength: 3 })),
    exclude: fc.option(fc.dictionary(fc.constantFrom("status", "text", "ghost"), fc.array(fc.string(), { maxLength: 3 })), { nil: undefined }),
  });

  it("is idempotent: cleaning a clean query drops nothing and changes nothing", () => {
    fc.assert(
      fc.property(anyQuery, (query) => {
        const once = cleanQuery(definition, query);
        const twice = cleanQuery(definition, once.query);
        expect(twice.dropped).toEqual([]);
        expect(twice.query).toEqual(once.query);
      }),
    );
  });

  it("keeps only known keys with accepted values, and never an included value in the is-not set", () => {
    fc.assert(
      fc.property(anyQuery, (query) => {
        const { query: clean } = cleanQuery(definition, query);
        expect(Object.keys(clean.filters).every((key) => ["status", "created", "text"].includes(key))).toBe(true);
        for (const [key, values] of Object.entries(clean.exclude ?? {})) {
          expect(key).toBe("status");
          expect(values.some((value) => (clean.filters[key] ?? []).includes(value))).toBe(false);
        }
      }),
    );
  });
});

describe("facetCounts properties", () => {
  interface Row {
    id: string;
    status: string;
  }
  const faceted = defineList<Row>({
    id: "test.facet.props",
    columns: [{ key: "id", label: "Id" }],
    filters: [{ key: "status", label: "Status", kind: "multi", facet: true, options: [{ value: "open", label: "Open" }, { value: "closed", label: "Closed" }] }],
    rowId: (row) => row.id,
  });
  const rows = fc.array(fc.record({ id: fc.uuid(), status: fc.constantFrom("open", "closed", "other") }), { maxLength: 30 });

  it("counts each option at most once per row, and without filters equals the plain tally", () => {
    fc.assert(
      fc.property(rows, (list) => {
        const counts = facetCounts(list, faceted, emptyQuery(faceted)).status ?? {};
        for (const value of ["open", "closed"]) expect(counts[value]).toBe(list.filter((row) => row.status === value).length);
        expect(Object.values(counts).reduce((sum, count) => sum + count, 0)).toBeLessThanOrEqual(list.length);
      }),
    );
  });

  it("leaves a filter's own selection out of its own counts", () => {
    fc.assert(
      fc.property(rows, fc.constantFrom("open", "closed"), (list, value) => {
        const base = facetCounts(list, faceted, emptyQuery(faceted));
        const chosen = facetCounts(list, faceted, { ...emptyQuery(faceted), filters: { status: [value] } });
        const excluded = facetCounts(list, faceted, { ...emptyQuery(faceted), exclude: { status: [value] } });
        expect(chosen).toEqual(base);
        expect(excluded).toEqual(base);
      }),
    );
  });
});

describe("toCsv properties", () => {
  const cell = fc.string({ unit: fc.constantFrom("a", "b", " ", ",", '"', "\n", "\r", "=", "+", "é") });

  /** A minimal reader of the writer's own format: every cell quoted, CRLF between lines. */
  function readCsv(text: string): string[][] {
    const rowsOut: string[][] = [];
    let row: string[] = [];
    let current = "";
    let quoted = false;
    for (let index = text.startsWith("﻿") ? 1 : 0; index < text.length; index += 1) {
      const char = text.charAt(index);
      if (quoted) {
        if (char === '"' && text.charAt(index + 1) === '"') {
          current += '"';
          index += 1;
        } else if (char === '"') quoted = false;
        else current += char;
      } else if (char === '"') quoted = true;
      else if (char === ",") {
        row.push(current);
        current = "";
      } else if (char === "\r") {
        row.push(current);
        rowsOut.push(row);
        row = [];
        current = "";
        index += 1;
      }
    }
    return rowsOut;
  }

  it("reads back to the labels and cells, with a formula start neutralized by one apostrophe", () => {
    fc.assert(
      fc.property(fc.array(fc.array(cell, { minLength: 2, maxLength: 2 }), { maxLength: 8 }), (cells) => {
        const columns = [{ key: "a", label: "A" }, { key: "b", label: "B" }];
        const data = cells.map(([a, b]) => ({ a: a ?? "", b: b ?? "" }));
        const parsed = readCsv(toCsv(columns, data));
        expect(parsed[0]).toEqual(["A", "B"]);
        expect(parsed.length).toBe(data.length + 1);
        parsed.slice(1).forEach((line, rowIndex) => {
          for (const [columnIndex, key] of (["a", "b"] as const).entries()) {
            const original = data[rowIndex]?.[key] ?? "";
            expect(line[columnIndex]).toBe(/^[=+\-@\t\r]/.test(original) ? `'${original}` : original);
          }
        });
      }),
    );
  });
});

describe("useUrlState properties", () => {
  interface State {
    page: number;
    q: string;
  }
  const fromQuery = (query: LocationQuery): State => ({
    page: Number(query.page ?? 1),
    q: typeof query.q === "string" ? query.q : "",
  });
  const toQuery = (state: State): Record<string, string> => ({
    ...(state.page > 1 ? { page: String(state.page) } : {}),
    ...(state.q === "" ? {} : { q: state.q }),
  });

  it("writes any filter text and page to the URL, and the URL reads back as the same state", async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/", component: { render: () => null } }],
    });
    await router.push("/");
    let state!: State;
    const Host = defineComponent({
      setup() {
        state = useUrlState(fromQuery, toQuery, ["q"]);
        return () => h("div");
      },
    });
    mount(Host, { global: { plugins: [router] } });
    await fc.assert(
      fc.asyncProperty(fc.string(), fc.integer({ min: 1, max: 50 }), async (q, page) => {
        state.q = q;
        await flushPromises();
        state.page = page;
        await flushPromises();
        expect(fromQuery(router.currentRoute.value.query)).toEqual({ page, q });
      }),
    );
  });
});

describe("useList properties", () => {
  interface Row {
    id: string;
  }
  const definition = defineList<Row>({
    id: "props.uselist",
    rowId: (row) => row.id,
    columns: [
      { key: "id", label: "Id", sortable: true },
      { key: "name", label: "Name", sortable: true },
      { key: "note", label: "Note" },
    ],
    defaultSort: { key: "id", direction: "asc" },
    filters: [{ key: "status", label: "Status", kind: "multi", options: ["open", "doing", "done"].map((value) => ({ value, label: value })) }],
    quickFilters: [
      { key: "active", label: "Active", filters: { status: ["open", "doing"] } },
      { key: "notDone", label: "Not done", exclude: { status: ["done"] } },
    ],
  });
  const statuses = fc.subarray(["open", "doing", "done"]);
  const sortKey = fc.constantFrom("id", "name", "note", "nope");
  const action = fc.oneof(
    sortKey.map((key) => (list: List<Row>) => list.toggleSort(key)),
    sortKey.map((key) => (list: List<Row>) => list.addSort(key)),
    statuses.map((values) => (list: List<Row>) => list.setFilter("status", values)),
    statuses.map((values) => (list: List<Row>) => list.setExclude("status", values)),
    fc.constantFrom("active", "notDone", "nope").map((key) => (list: List<Row>) => list.toggleQuick(key)),
    fc.string({ maxLength: 8 }).map((q) => (list: List<Row>) => (list.query.q = q)),
    fc.constant((list: List<Row>) => list.clearFilters()),
  );

  it("after any sequence of actions the query is well formed and the URL reads back as the same query", async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
    await router.push("/");
    localStorage.clear();
    let list!: List<Row>;
    const Host = defineComponent({
      setup() {
        list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) });
        return () => h("div");
      },
    });
    mount(Host, { global: { plugins: [router] } });
    await fc.assert(
      fc.asyncProperty(fc.array(action, { maxLength: 12 }), async (actions) => {
        await router.push("/");
        await flushPromises();
        for (const run of actions) {
          run(list);
          await flushPromises();
          const { query } = list;
          const levels = [...(query.sort === null ? [] : [query.sort]), ...(query.then ?? [])];
          expect(new Set(levels.map((level) => level.key)).size).toBe(levels.length);
          expect(levels.every((level) => level.key === "id" || level.key === "name")).toBe(true);
          expect(query.then === undefined || query.then.length > 0).toBe(true);
          expect(Object.values(query.filters).every((values) => values.length > 0)).toBe(true);
          expect(query.exclude === undefined || Object.values(query.exclude).every((values) => values.length > 0)).toBe(true);
          expect(Object.entries(query.exclude ?? {}).every(([key, values]) => values.every((value) => !(query.filters[key] ?? []).includes(value)))).toBe(true);
          expect(queryToUrl(definition, queryFromUrl(definition, router.currentRoute.value.query))).toEqual(queryToUrl(definition, query));
        }
      }),
      { numRuns: 60 },
    );
  });

  it("a value is never both 'is' and 'is not': the latest action wins", async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
    await router.push("/");
    let list!: List<Row>;
    const Host = defineComponent({
      setup() {
        list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) });
        return () => h("div");
      },
    });
    mount(Host, { global: { plugins: [router] } });
    list.setFilter("status", ["open", "done"]);
    list.toggleQuick("notDone");
    expect(list.query.filters).toEqual({ status: ["open"] });
    expect(list.query.exclude).toEqual({ status: ["done"] });
    expect(list.quickActive("notDone")).toBe(true);
    list.setFilter("status", ["done"]);
    expect(list.query.exclude).toBeUndefined();
  });

  it("a quick filter toggled twice leaves the filters as they were when it was off", async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
    await router.push("/");
    let list!: List<Row>;
    const Host = defineComponent({
      setup() {
        list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) });
        return () => h("div");
      },
    });
    mount(Host, { global: { plugins: [router] } });
    fc.assert(
      fc.property(statuses, fc.constantFrom("active", "notDone"), (values, key) => {
        list.clearFilters();
        list.setFilter("status", values);
        // Already on, or "Not done" while "done" is picked: turning it on takes "done" out (the latest action wins).
        if (list.quickActive(key) || (key === "notDone" && values.includes("done"))) return;
        const before = JSON.stringify([list.query.filters, list.query.exclude ?? {}]);
        list.toggleQuick(key);
        expect(list.quickActive(key)).toBe(true);
        list.toggleQuick(key);
        expect(list.quickActive(key)).toBe(false);
        const after = JSON.stringify([list.query.filters, list.query.exclude ?? {}]);
        if (key === "notDone") expect(after).toBe(before);
      }),
    );
  });
});
