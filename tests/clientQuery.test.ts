// The list query over rows the page holds (applyListQuery, listOptionsOf, useClientList), the sortValue and
// filterValue columns, and facet counts by id. Synthetic data only.
import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { applyListQuery, defineList, emptyQuery, facetCounts, listOptionsOf, NONE_VALUE, useClientList, type List, type ListQuery } from "../src";
import { cleanup, mountAttached } from "./helpers";

interface Shipment {
  id: string;
  title: string;
  placeId: string;
  placeName: string;
  /** ISO day. */
  due: string;
  weight: number;
  tags: string[];
}

const ship = (id: string, title: string, place: [string, string], due: string, weight: number, tags: string[] = []): Shipment => ({
  id,
  title,
  placeId: place[0],
  placeName: place[1],
  due,
  weight,
  tags,
});

const KYIV: [string, string] = ["12", "Kyiv"];
const LVIV: [string, string] = ["7", "Lviv"];
const ODESA: [string, string] = ["3", "Odesa"];

const rows: Shipment[] = [
  ship("1", "Bolts 10", KYIV, "2026-03-05", 40, ["urgent"]),
  ship("2", "Bolts 2", LVIV, "2026-11-20", 5),
  ship("3", "Nuts", KYIV, "2026-01-15", 12, ["urgent", "fragile"]),
  ship("4", "Washers", ODESA, "2025-12-31", 12),
  ship("5", "Screws", LVIV, "2026-02-01", 7, ["fragile"]),
];

/** "5 Mar 2026": a shown date that would sort wrong as text. */
const shownDay = (iso: string): string => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const definition = defineList<Shipment>({
  id: "test.client",
  rowId: (row) => row.id,
  pageSize: 2,
  searchIn: [
    { key: "title", label: "Title" },
    { key: "place", label: "Place" },
  ],
  columns: [
    { key: "title", label: "Title", sortable: true, pinned: true },
    { key: "place", label: "Place", sortable: true, value: (row) => row.placeName, filterValue: (row) => row.placeId },
    { key: "due", label: "Due", sortable: true, value: (row) => shownDay(row.due), sortValue: (row) => row.due },
    { key: "weight", label: "Weight", sortable: true, value: (row) => `${String(row.weight)} kg`, sortValue: (row) => row.weight },
    { key: "tags", label: "Tags" },
  ],
  filters: [
    { key: "place", label: "Place", kind: "multi", facet: true, options: [KYIV, LVIV, ODESA].map(([value, label]) => ({ value, label })) },
    { key: "tags", label: "Tags", kind: "multi", none: true, options: [{ value: "urgent", label: "Urgent" }, { value: "fragile", label: "Fragile" }] },
    { key: "title", label: "Title has", kind: "text" },
  ],
});

const query = (over: Partial<ListQuery> = {}): ListQuery => ({ ...emptyQuery(definition), ...over });
const ids = (list: readonly Shipment[]): string[] => list.map((row) => row.id);
/** A page size that holds every row. */
const ALL = 100;

afterEach(cleanup);

describe("applyListQuery", () => {
  it("returns the first page and the total without a query", () => {
    expect(applyListQuery(rows, definition, query())).toEqual({ rows: rows.slice(0, 2), total: 5 });
  });

  it("pages by query.page at query.size, else the definition's page size", () => {
    expect(ids(applyListQuery(rows, definition, query({ page: 3 })).rows)).toEqual(["5"]);
    expect(ids(applyListQuery(rows, definition, query({ page: 2, size: 3 })).rows)).toEqual(["4", "5"]);
    expect(applyListQuery(rows, definition, query({ page: 9 }))).toEqual({ rows: [], total: 5 });
  });

  it("searches the shown text of every column, or only the qIn field", () => {
    expect(ids(applyListQuery(rows, definition, query({ q: " kyiv ", size: ALL })).rows)).toEqual(["1", "3"]);
    expect(ids(applyListQuery(rows, definition, query({ q: "mar 2026", size: ALL })).rows)).toEqual(["1"]);
    // "12 kg" of rows 3 and 4; row 1 has the place id 12 but shows "Kyiv", so the search does not find it.
    expect(ids(applyListQuery(rows, definition, query({ q: "12", size: ALL })).rows)).toEqual(["3", "4"]);
    expect(applyListQuery(rows, definition, query({ q: "bolts", qIn: "place", size: ALL })).total).toBe(0);
  });

  it("applies is, is not, none and text filters", () => {
    expect(ids(applyListQuery(rows, definition, query({ filters: { tags: ["urgent"] }, size: ALL })).rows)).toEqual(["1", "3"]);
    expect(ids(applyListQuery(rows, definition, query({ filters: {}, exclude: { tags: ["fragile"] }, size: ALL })).rows)).toEqual(["1", "2", "4"]);
    expect(ids(applyListQuery(rows, definition, query({ filters: { tags: [NONE_VALUE] }, size: ALL })).rows)).toEqual(["2", "4"]);
    expect(ids(applyListQuery(rows, definition, query({ filters: { title: ["bolts"] }, size: ALL })).rows)).toEqual(["1", "2"]);
  });

  it("sorts text with numbers in order and by several levels", () => {
    const byTitle = applyListQuery(rows, definition, query({ sort: { key: "title", direction: "asc" }, size: ALL }));
    expect(ids(byTitle.rows)).toEqual(["2", "1", "3", "5", "4"]);
    const twoLevels = query({ sort: { key: "place", direction: "asc" }, then: [{ key: "title", direction: "desc" }], size: ALL });
    expect(ids(applyListQuery(rows, definition, twoLevels).rows)).toEqual(["3", "1", "5", "2", "4"]);
  });

  it("keeps the rows' order for a sort key that names no column", () => {
    expect(ids(applyListQuery(rows, definition, query({ sort: { key: "newest", direction: "asc" }, size: ALL })).rows)).toEqual(["1", "2", "3", "4", "5"]);
  });
});

describe("sortValue", () => {
  it("sorts a formatted date by its ISO day, not by the shown text", () => {
    const sorted = applyListQuery(rows, definition, query({ sort: { key: "due", direction: "asc" }, size: ALL })).rows;
    expect(ids(sorted)).toEqual(["4", "3", "5", "1", "2"]);
    expect(sorted.map((row) => shownDay(row.due)).slice(0, 2)).toEqual(["31 Dec 2025", "15 Jan 2026"]);
  });

  it("sorts numbers as numbers, descending too, ties in the rows' order", () => {
    expect(ids(applyListQuery(rows, definition, query({ sort: { key: "weight", direction: "desc" }, size: ALL })).rows)).toEqual(["1", "3", "4", "5", "2"]);
  });
});

describe("filterValue", () => {
  it("filters by the id while the cell shows the name", () => {
    expect(ids(applyListQuery(rows, definition, query({ filters: { place: ["12"] }, size: ALL })).rows)).toEqual(["1", "3"]);
    expect(applyListQuery(rows, definition, query({ filters: { place: ["Kyiv"] }, size: ALL })).total).toBe(0);
    expect(ids(applyListQuery(rows, definition, query({ filters: {}, exclude: { place: ["7"] }, size: ALL })).rows)).toEqual(["1", "3", "4"]);
  });

  it("counts facets by id", () => {
    expect(facetCounts(rows, definition, query()).place).toEqual({ "12": 2, "7": 2, "3": 1 });
    expect(facetCounts(rows, definition, query({ filters: { tags: ["urgent"] } })).place).toEqual({ "12": 2, "7": 0, "3": 0 });
  });

  it("takes an array for a multi-valued field", () => {
    const tagged = defineList<Shipment>({ ...definition, columns: [...definition.columns.filter((column) => column.key !== "tags"), { key: "tags", label: "Tags", value: (row) => row.tags.join(", "), filterValue: (row) => row.tags }] });
    expect(ids(applyListQuery(rows, tagged, query({ filters: { tags: ["fragile"] }, size: ALL })).rows)).toEqual(["3", "5"]);
  });
});

describe("listOptionsOf", () => {
  it("gives the distinct shown values sorted, without empties", () => {
    expect(listOptionsOf(rows, definition, "title").map((option) => option.value)).toEqual(["Bolts 2", "Bolts 10", "Nuts", "Screws", "Washers"]);
    expect(listOptionsOf([...rows, ship("6", "", KYIV, "2026-01-01", 1)], definition, "title")).toHaveLength(5);
  });

  it("gives ids as values and names as labels for a filterValue column", () => {
    expect(listOptionsOf(rows, definition, "place")).toEqual([
      { value: "12", label: "Kyiv" },
      { value: "7", label: "Lviv" },
      { value: "3", label: "Odesa" },
    ]);
  });

  it("splits a raw array field into its items", () => {
    expect(listOptionsOf(rows, definition, "tags")).toEqual([
      { value: "fragile", label: "fragile" },
      { value: "urgent", label: "urgent" },
    ]);
  });
});

describe("useClientList", () => {
  async function mountList(url: string): Promise<{ list: List<Shipment>; source: { value: Shipment[] } }> {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
    await router.push(url);
    localStorage.clear();
    const source = ref<Shipment[]>([...rows]);
    let list!: List<Shipment>;
    const Host = defineComponent({
      setup() {
        list = useClientList(definition, source);
        return () => h("p", list.rows.value.map((row) => row.title).join("|"));
      },
    });
    mountAttached(Host, { global: { plugins: [router] } });
    await flushPromises();
    return { list, source };
  }

  it("shows the URL's page of the filtered, sorted rows with total and facet counts", async () => {
    const { list } = await mountList("/?f.place=12,7&sort=-due&page=2");
    expect(ids(list.rows.value)).toEqual(["5", "3"]);
    expect(list.total.value).toBe(4);
    expect(list.pages.value).toBe(2);
    expect(list.facets.value.place).toEqual({ "12": 2, "7": 2, "3": 1 });
  });

  it("follows new rows and a new query", async () => {
    const { list, source } = await mountList("/");
    source.value = [...rows, ship("6", "Anchors", ODESA, "2026-04-01", 9)];
    list.setFilter("place", ["3"]);
    await flushPromises();
    expect(list.total.value).toBe(2);
    expect(list.facets.value.place?.["3"]).toBe(2);
  });

  it("hands Export every matching row", async () => {
    const { list } = await mountList("/?f.tags=urgent");
    expect(ids(await (list.fetchAll?.(list.query) ?? Promise.resolve([])))).toEqual(["1", "3"]);
  });
});
