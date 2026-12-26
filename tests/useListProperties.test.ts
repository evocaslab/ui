import { flushPromises, mount } from "@vue/test-utils";
import fc from "fast-check";
import { computed, defineComponent, h, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { describe, expect, it } from "vitest";

import { defineList, useList, type List } from "../src";
import type { ColumnPin, ListColumn, ListDefinition } from "../src/lists/listDefinition";
import { pageCount } from "../src/lists/paging";

// Property tests (fast-check) of the composable `useList`: rules its documentation states, for any input. Each run
// mounts a small host the way an app page does (memory router, the list's state in the URL).

interface Row {
  id: string;
}

// Each run mounts a host; 50 runs keep every test well under the 300 ms slow-test mark.
const RUNS = { numRuns: 50 };
const PAGE_SIZES = [10, 25, 50] as const;

async function mountList(definition: ListDefinition<Row>, rows = ref<readonly Row[]>([]), total = ref(0)) {
  localStorage.clear();
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows, total });
      return () => h("div");
    },
  });
  const wrapper = mount(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { list, rows, total, unmount: () => wrapper.unmount() };
}

const pagingList = defineList<Row>({
  id: "props.paging",
  rowId: (row) => row.id,
  pageSize: 25,
  pageSizes: PAGE_SIZES,
  loadMore: true,
  columns: [{ key: "id", label: "Id" }],
});

const pageSize = fc.constantFrom(...PAGE_SIZES);
const paging = fc.constantFrom<"pages" | "more">("pages", "more");
const rowsOf = (count: number): Row[] => Array.from({ length: count }, (_, at) => ({ id: String(at) }));

describe("useList paging properties", () => {
  it("asks numbered pages for one page at (page - 1) * pageSize and Load more for the first page * pageSize rows", async () => {
    await fc.assert(
      fc.asyncProperty(paging, pageSize, fc.integer({ min: 1, max: 40 }), async (mode, size, page) => {
        const { list, unmount } = await mountList(pagingList);
        list.prefs.paging = mode;
        list.prefs.pageSize = size;
        await flushPromises();
        list.query.page = page;
        await flushPromises();
        const { offset, limit } = list.range.value;
        expect(list.pageSize.value).toBe(size);
        expect(offset).toBeGreaterThanOrEqual(0);
        expect(limit).toBeGreaterThan(0);
        expect({ offset, limit }).toEqual(mode === "more" ? { offset: 0, limit: page * size } : { offset: (page - 1) * size, limit: size });
        unmount();
      }),
      RUNS,
    );
  });

  it("goes back to page 1 when the page size or the paging mode changes", async () => {
    await fc.assert(
      fc.asyncProperty(paging, pageSize, fc.integer({ min: 2, max: 40 }), fc.boolean(), async (mode, size, page, changeMode) => {
        const { list, unmount } = await mountList(pagingList);
        list.prefs.paging = mode;
        list.prefs.pageSize = size;
        await flushPromises();
        list.query.page = page;
        await flushPromises();
        expect(list.query.page).toBe(page);
        if (changeMode) list.prefs.paging = mode === "more" ? "pages" : "more";
        else list.prefs.pageSize = PAGE_SIZES.find((other) => other !== size) ?? size;
        await flushPromises();
        expect(list.query.page).toBe(1);
        unmount();
      }),
      RUNS,
    );
  });

  it("Load more never asks past the total, stops when every row is shown, and does nothing with numbered pages", async () => {
    await fc.assert(
      fc.asyncProperty(paging, pageSize, fc.integer({ min: 0, max: 200 }), fc.integer({ min: 1, max: 25 }), async (mode, size, count, clicks) => {
        const { list, rows, total, unmount } = await mountList(pagingList);
        list.prefs.paging = mode;
        list.prefs.pageSize = size;
        total.value = count;
        await flushPromises();
        const lastPage = Math.max(1, pageCount(count, size));
        for (let click = 0; click < clicks; click += 1) {
          // The server answers the range asked for: the first `limit` rows (Load more) or one page.
          const { offset, limit } = list.range.value;
          rows.value = rowsOf(Math.max(0, Math.min(limit, count - offset)));
          expect(list.canLoadMore.value).toBe(rows.value.length < count);
          const before = list.query.page;
          list.loadMore();
          if (mode === "pages" || !list.canLoadMore.value) expect(list.query.page).toBe(before);
          expect(list.query.page).toBeLessThanOrEqual(mode === "more" ? lastPage : 1);
        }
        unmount();
      }),
      RUNS,
    );
  });

  it("does not read total during setup, so a total derived from list.query works and still clamps the page", async () => {
    localStorage.clear();
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
    await router.push("/?page=5");
    const all = ref(rowsOf(30));
    let list!: List<Row>;
    const Host = defineComponent({
      setup() {
        const rows = computed(() => {
          const needle = list.query.q;
          return needle === "" ? all.value : all.value.filter((row) => row.id.includes(needle));
        });
        const total = computed(() => rows.value.length);
        list = useList(pagingList, { rows, total });
        return () => h("div");
      },
    });
    const wrapper = mount(Host, { global: { plugins: [router] } });
    await flushPromises();
    expect(list.query.page).toBe(2);
    all.value = rowsOf(10);
    await flushPromises();
    expect(list.query.page).toBe(1);
    wrapper.unmount();
  });

  it("does not clamp a page change against a total that has not changed: it may be the previous query's", async () => {
    const { list, total, unmount } = await mountList(pagingList);
    total.value = 10;
    await flushPromises();
    list.query.page = 5;
    await flushPromises();
    expect(list.query.page).toBe(5);
    unmount();
  });
});

interface ColumnSpec {
  pinned: boolean;
  stick: ColumnPin | undefined;
  hidden: boolean;
  userPin: ColumnPin | undefined;
}

const pin = fc.constantFrom<ColumnPin>("start", "none", "end");
const columnSpec: fc.Arbitrary<ColumnSpec> = fc.record({
  // About one column in five is the row's name (`pinned`).
  pinned: fc.integer({ min: 0, max: 4 }).map((roll) => roll === 0),
  stick: fc.option(pin, { nil: undefined }),
  hidden: fc.boolean(),
  userPin: fc.option(pin, { nil: undefined }),
});
const columnsCase = fc
  .array(columnSpec, { minLength: 1, maxLength: 7 })
  .chain((specs) => fc.tuple(fc.constant(specs), fc.shuffledSubarray([...specs.keys(), specs.length]), fc.boolean()));

const PIN_GROUP: Record<ColumnPin, number> = { start: 0, none: 1, end: 2 };

function columnOf(spec: ColumnSpec, at: number): ListColumn<Row> {
  return { key: `c${String(at)}`, label: `C${String(at)}`, ...(spec.pinned ? { pinned: true } : {}), ...(spec.stick === undefined ? {} : { stick: spec.stick }) };
}

describe("useList column properties", () => {
  it("shows every column the user did not hide, start pins first, then the rest, then end pins, each in user order", async () => {
    await fc.assert(
      fc.asyncProperty(columnsCase, async ([specs, orderAt, sticky]) => {
        const columns = specs.map(columnOf);
        const definition = defineList<Row>({ id: "props.columns", rowId: (row) => row.id, columns, table: { sticky } });
        const { list, unmount } = await mountList(definition);
        // The column chooser never hides a pinned column (the row's name).
        list.prefs.hidden = columns.filter((column, at) => specs[at]?.hidden === true && column.pinned !== true).map((column) => column.key);
        list.prefs.order = orderAt.map((at) => `c${String(at)}`);
        list.prefs.pins = Object.fromEntries(specs.flatMap((spec, at) => (spec.userPin === undefined ? [] : [[`c${String(at)}`, spec.userPin]])));
        const shown = list.visibleColumns.value.map((column) => column.key);

        // A permutation of the columns not hidden.
        const expectedKeys = columns.map((column) => column.key).filter((key) => !list.prefs.hidden.includes(key));
        expect([...shown].sort()).toEqual([...expectedKeys].sort());

        // Pins only in a sticky table; a `pinned` column always sticks to the start.
        const expectedPin = (at: number): ColumnPin => {
          const spec = specs[at];
          if (!sticky || spec === undefined) return "none";
          return spec.pinned ? "start" : (spec.userPin ?? spec.stick ?? "none");
        };
        for (const [at, column] of columns.entries()) expect(list.pinOf(column.key)).toBe(expectedPin(at));

        // Order: pin group, then pinned columns in definition order, then user order (unlisted last), then definition order.
        const rank = (key: string): number => (list.prefs.order.includes(key) ? list.prefs.order.indexOf(key) : list.prefs.order.length);
        const sortKey = (key: string): number[] => {
          const at = columns.findIndex((column) => column.key === key);
          const pinned = specs[at]?.pinned === true;
          return [PIN_GROUP[expectedPin(at)], pinned ? 0 : 1, pinned ? 0 : rank(key), at];
        };
        const compare = (a: string, b: string): number => {
          const left = sortKey(a);
          const right = sortKey(b);
          return left.map((value, at) => value - (right[at] ?? 0)).find((difference) => difference !== 0) ?? 0;
        };
        expect(shown).toEqual([...expectedKeys].sort(compare));
        if (sticky && columns.some((column) => column.pinned === true)) expect(columns.find((column) => column.key === shown[0])?.pinned).toBe(true);
        unmount();
      }),
      RUNS,
    );
  });
});

const filterList = defineList<Row>({
  id: "props.filters",
  rowId: (row) => row.id,
  defaultSort: { key: "a", direction: "asc" },
  columns: [
    { key: "a", label: "A", sortable: true },
    { key: "b", label: "B", sortable: true },
    { key: "c", label: "C", sortable: true },
    { key: "d", label: "D" },
  ],
  filters: [
    { key: "status", label: "Status", kind: "multi", options: ["open", "done", "held"].map((value) => ({ value, label: value })) },
    { key: "kind", label: "Kind", kind: "select", options: ["bug", "task"].map((value) => ({ value, label: value })) },
  ],
});

const filterKey = fc.constantFrom("status", "kind");
const filterValues = fc.uniqueArray(fc.constantFrom("open", "done", "held", "bug", "task"), { maxLength: 3 });
const filterStep = fc.record({ exclude: fc.boolean(), key: filterKey, values: filterValues });

describe("useList filter and sort properties", () => {
  it("keeps only non-empty filters and exclusions, and clearFilters empties the search, filters and exclusions", async () => {
    await fc.assert(
      fc.asyncProperty(fc.string({ maxLength: 12 }), fc.array(filterStep, { maxLength: 6 }), async (q, steps) => {
        const { list, unmount } = await mountList(filterList);
        list.query.q = q;
        for (const step of steps) {
          if (step.exclude) list.setExclude(step.key, step.values);
          else list.setFilter(step.key, step.values);
          const set = step.exclude ? list.query.exclude : list.query.filters;
          expect(set?.[step.key]).toEqual(step.values.length === 0 ? undefined : step.values);
          for (const values of Object.values(list.query.filters)) expect(values.length).toBeGreaterThan(0);
          if (list.query.exclude !== undefined) expect(Object.keys(list.query.exclude).length).toBeGreaterThan(0);
        }
        await flushPromises();
        list.clearFilters();
        await flushPromises();
        expect(list.query.q).toBe("");
        expect(list.query.filters).toEqual({});
        expect(list.query.exclude).toBeUndefined();
        expect(list.active.value).toEqual([]);
        unmount();
      }),
      RUNS,
    );
  });

  it("sorts only by sortable columns and never by one column twice, for any clicks and shift-clicks", async () => {
    const click = fc.record({ shift: fc.boolean(), key: fc.constantFrom("a", "b", "c", "d", "missing") });
    await fc.assert(
      fc.asyncProperty(fc.array(click, { maxLength: 12 }), async (clicks) => {
        const { list, unmount } = await mountList(filterList);
        for (const { shift, key } of clicks) {
          if (shift) list.addSort(key);
          else list.toggleSort(key);
          const levels = [...(list.query.sort === null ? [] : [list.query.sort]), ...(list.query.then ?? [])];
          const keys = levels.map((level) => level.key);
          expect(new Set(keys).size).toBe(keys.length);
          for (const levelKey of keys) expect(["a", "b", "c"]).toContain(levelKey);
          if (list.query.then !== undefined) expect(list.query.then.length).toBeGreaterThan(0);
        }
        unmount();
      }),
      RUNS,
    );
  });
});
