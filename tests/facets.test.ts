// Facet counts, "is not" in the URL, and the tri-state value filters. Synthetic data only.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import {
  activeFilters,
  cleanQuery,
  defineList,
  emptyQuery,
  facetCounts,
  queryFromUrl,
  queryToUrl,
  sameFilters,
  savedPart,
  viewQuery,
  UiFiltersPanel,
  UiListState,
  useList,
  type FacetCounts,
  type List,
} from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
  corps: string;
  status: string;
}

const definition = defineList<Row>({
  id: "test.facets",
  rowId: (row) => row.id,
  columns: [
    { key: "id", label: "Id", pinned: true },
    { key: "corps", label: "Corps" },
    { key: "status", label: "Status" },
  ],
  filters: [
    {
      key: "corps",
      label: "Corps",
      kind: "multi",
      facet: true,
      options: [
        { value: "a", label: "Corps A" },
        { value: "b", label: "Corps B" },
        { value: "c", label: "Corps C" },
      ],
    },
    { key: "status", label: "Status", kind: "select", facet: true, options: [{ value: "open", label: "Open" }, { value: "done", label: "Done" }] },
  ],
});

const rows: Row[] = [
  { id: "1", corps: "a", status: "open" },
  { id: "2", corps: "a", status: "done" },
  { id: "3", corps: "b", status: "open" },
  { id: "4", corps: "b", status: "open" },
  { id: "5", corps: "c", status: "done" },
];

describe("facetCounts", () => {
  it("counts every option over all rows without active filters", () => {
    expect(facetCounts(rows, definition, emptyQuery(definition))).toEqual({
      corps: { a: 2, b: 2, c: 1 },
      status: { open: 3, done: 2 },
    });
  });

  it("counts within the other filters and leaves the value's own filter out", () => {
    const query = { ...emptyQuery(definition), filters: { status: ["open"], corps: ["a"] } };
    const counts = facetCounts(rows, definition, query);
    expect(counts.corps).toEqual({ a: 1, b: 2, c: 0 }); // status=open applies, corps=a does not
    expect(counts.status).toEqual({ open: 1, done: 1 }); // corps=a applies, status does not
  });

  it("applies an is-not of another filter and ignores the own is-not", () => {
    const query = { ...emptyQuery(definition), exclude: { corps: ["b"] } };
    const counts = facetCounts(rows, definition, query);
    expect(counts.status).toEqual({ open: 1, done: 2 });
    expect(counts.corps).toEqual({ a: 2, b: 2, c: 1 });
  });

  it("applies the search to every count", () => {
    expect(facetCounts(rows, definition, { ...emptyQuery(definition), q: "done" }).corps).toEqual({ a: 1, b: 0, c: 1 });
  });
});

describe("is-not in the query", () => {
  it("writes f.<key>_not and parses it back", () => {
    const query = { ...emptyQuery(definition), filters: { corps: ["a"] }, exclude: { corps: ["b", "c"], status: ["done"] } };
    const url = queryToUrl(definition, query);
    expect(url).toEqual({ "f.corps": "a", "f.corps_not": "b,c", "f.status_not": "done" });
    expect(queryFromUrl(definition, url)).toEqual(query);
  });

  it("leaves defaults out of the URL", () => {
    expect(queryToUrl(definition, { ...emptyQuery(definition), exclude: {} })).toEqual({});
    expect(queryToUrl(definition, { ...emptyQuery(definition), exclude: { corps: [] } })).toEqual({});
  });

  it("ignores a hand-edited unknown key, option, or a value that is also chosen", () => {
    const url = { "f.nope_not": "a", "f.corps_not": "zzz,b,a", "f.corps": "a", "f.status_not": ["", "x"] };
    const query = queryFromUrl(definition, url as never);
    expect(query.exclude).toEqual({ corps: ["b"] });
    expect(queryFromUrl(definition, { "f.corps_not": "zzz" }).exclude).toBeUndefined();
  });

  it("cleanQuery drops dead is-not values and counts them", () => {
    const query = { ...emptyQuery(definition), exclude: { corps: ["a", "gone"], old: ["x"] } };
    const { query: cleaned, dropped } = cleanQuery(definition, query);
    expect(cleaned.exclude).toEqual({ corps: ["a"] });
    expect(dropped.flatMap((item) => item.values).sort()).toEqual(["gone", "x"]);
  });

  it("flows into the saved part of a view and its URL form", () => {
    const query = { ...emptyQuery(definition), exclude: { corps: ["a"] } };
    expect(savedPart(definition, query).exclude).toEqual({ corps: ["a"] });
    expect(viewQuery(definition, query)).toEqual({ "f.corps_not": "a" });
  });

  it("is part of the filter identity and of the words", () => {
    const query = { ...emptyQuery(definition), exclude: { corps: ["a"] } };
    expect(sameFilters(query, emptyQuery(definition))).toBe(false);
    expect(activeFilters(definition, query)).toEqual([{ key: "corps", label: "Corps", text: "not Corps A", not: true }]);
  });
});

const Panel: Component = UiFiltersPanel;
const State: Component = UiListState;

async function setup(facets: FacetCounts, url = "/") {
  localStorage.clear();
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(url);
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([]), total: ref(0), facets: ref(facets) });
      return () => h("div", [h(Panel, { list }), h(State, { status: "no-results", active: list.active.value })]);
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  return { wrapper, list, router };
}

afterEach(cleanup);

function facetLabels(wrapper: { findAll: (selector: string) => { text: () => string }[] }): string[] {
  return wrapper.findAll('[data-testid^="facet-corps-"]').map((button) => button.text().replace(/\s+/g, " ").replace(/^\S+ /, ""));
}

describe("facet filters in the panel", () => {
  it("shows counts and orders by count; options without counts keep their order", async () => {
    const { wrapper } = await setup({ corps: { c: 9, a: 3 } });
    expect(facetLabels(wrapper)).toEqual(["Corps C (9)", "Corps A (3)", "Corps B"]);
    const none = await setup({});
    expect(facetLabels(none.wrapper)).toEqual(["Corps A", "Corps B", "Corps C"]);
  });

  it("cycles off, is, is not, off and keeps the URL in step", async () => {
    const { wrapper, list, router } = await setup({});
    const button = wrapper.get('[data-testid="facet-corps-a"]');
    await button.trigger("click");
    await flushPromises();
    expect(list.query.filters).toEqual({ corps: ["a"] });
    expect(router.currentRoute.value.query).toEqual({ "f.corps": "a" });
    await button.trigger("click");
    await flushPromises();
    expect(list.query.filters).toEqual({});
    expect(list.query.exclude).toEqual({ corps: ["a"] });
    expect(router.currentRoute.value.query).toEqual({ "f.corps_not": "a" });
    expect(button.text()).toContain("excluded");
    await button.trigger("click");
    await flushPromises();
    expect(list.query.exclude).toBeUndefined();
    expect(router.currentRoute.value.query).toEqual({});
  });

  it("a single-choice facet holds one is value", async () => {
    const { wrapper, list } = await setup({});
    await wrapper.get('[data-testid="facet-status-open"]').trigger("click");
    await wrapper.get('[data-testid="facet-status-done"]').trigger("click");
    expect(list.query.filters).toEqual({ status: ["done"] });
  });

  it("names an is-not filter in the chip (error class) and in the no-results text, and removes it", async () => {
    const { wrapper, list } = await setup({}, "/?f.corps_not=a");
    const chip = wrapper.get(".ui-list__chip");
    expect(chip.text()).toContain("Corps: not Corps A");
    expect(chip.classes()).toContain("ui-list__chip--not");
    expect(wrapper.text()).toContain("No match for Corps: not Corps A yet");
    await chip.get("button").trigger("click");
    await flushPromises();
    expect(list.query.exclude).toBeUndefined();
  });

  it("clear all removes is and is not", async () => {
    const { wrapper, list } = await setup({}, "/?f.corps=b&f.corps_not=a");
    await wrapper.get('[data-testid="filters-clear"]').trigger("click");
    expect(list.query.filters).toEqual({});
    expect(list.query.exclude).toBeUndefined();
  });

  it("ignores an unknown is-not key or option in the URL without an error", async () => {
    const { wrapper, list } = await setup({}, "/?f.nope_not=a&f.corps_not=zzz");
    expect(list.query.exclude).toBeUndefined();
    expect(wrapper.findAll(".ui-list__chip")).toHaveLength(0);
  });

  it("has no axe violations open, with counts and every state", async () => {
    const { wrapper } = await setup({ corps: { a: 3, b: 1 } }, "/?f.corps=a&f.corps_not=b");
    wrapper.get("details").element.setAttribute("open", "");
    const results = await axe.run(wrapper.element, axeOptions);
    expect(results.violations).toEqual([]);
  });

  it("is operable from the keyboard: each option is a native button", async () => {
    const { wrapper } = await setup({});
    for (const button of wrapper.findAll('[data-testid^="facet-corps-"]')) expect(button.element.tagName).toBe("BUTTON");
  });
});
