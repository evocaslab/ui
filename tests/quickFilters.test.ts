// The "none" option of a filter and the quick filter chips. Synthetic data only.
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
  NONE_VALUE,
  queryFromUrl,
  queryToUrl,
  quickFilterCounts,
  UiListToolbar,
  UiQuickFilters,
  useList,
  type List,
} from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
  owner: string;
  status: string;
}

const definition = defineList<Row>({
  id: "test.quick",
  rowId: (row) => row.id,
  columns: [
    { key: "id", label: "Id", pinned: true },
    { key: "owner", label: "Owner" },
    { key: "status", label: "Status" },
  ],
  filters: [
    { key: "owner", label: "Owner", kind: "multi", facet: true, none: true, options: [{ value: "ann", label: "Ann" }, { value: "bob", label: "Bob" }] },
    { key: "status", label: "Status", kind: "select", facet: true, options: [{ value: "open", label: "Open" }, { value: "failed", label: "Failed" }] },
  ],
  quickFilters: [
    { key: "failed", label: "Failed", filters: { status: ["failed"] } },
    { key: "unowned", label: "Unowned", filters: { owner: [NONE_VALUE] } },
    { key: "not-ann", label: "Not Ann", exclude: { owner: ["ann"] } },
  ],
});

const rows: Row[] = [
  { id: "1", owner: "ann", status: "open" },
  { id: "2", owner: "", status: "failed" },
  { id: "3", owner: "bob", status: "failed" },
  { id: "4", owner: "", status: "open" },
];

describe("the none option", () => {
  it("counts the empty rows and lets the others narrow it", () => {
    expect(facetCounts(rows, definition, emptyQuery(definition)).owner).toEqual({ ann: 1, bob: 1, [NONE_VALUE]: 2 });
    const failed = { ...emptyQuery(definition), filters: { status: ["failed"] } };
    expect(facetCounts(rows, definition, failed).owner).toEqual({ ann: 0, bob: 1, [NONE_VALUE]: 1 });
  });

  it("travels through the URL, survives cleaning and reads as a word", () => {
    const query = { ...emptyQuery(definition), filters: { owner: [NONE_VALUE] } };
    expect(queryFromUrl(definition, queryToUrl(definition, query)).filters).toEqual({ owner: [NONE_VALUE] });
    expect(cleanQuery(definition, query).dropped).toEqual([]);
    expect(activeFilters(definition, query)[0]?.text).toBe("none");
    const excluded = { ...emptyQuery(definition), exclude: { owner: [NONE_VALUE] } };
    expect(cleanQuery(definition, excluded).query.exclude).toEqual({ owner: [NONE_VALUE] });
  });

  it("is dropped by a filter without none", () => {
    const query = { ...emptyQuery(definition), filters: { status: [NONE_VALUE] } };
    expect(cleanQuery(definition, query).dropped).toEqual([{ key: "status", values: [NONE_VALUE] }]);
  });
});

describe("quickFilterCounts", () => {
  it("counts each chip on top of the other active filters", () => {
    expect(quickFilterCounts(rows, definition, emptyQuery(definition))).toEqual({ failed: 2, unowned: 2, "not-ann": 3 });
    const open = { ...emptyQuery(definition), filters: { status: ["open"] } };
    expect(quickFilterCounts(rows, definition, open)).toEqual({ failed: 2, unowned: 1, "not-ann": 1 });
  });
});

const Chips: Component = UiQuickFilters;
const Toolbar: Component = UiListToolbar;

async function setup(component: Component = Chips, def = definition) {
  localStorage.clear();
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      const source = ref(rows);
      list = useList(def, { rows: source, total: ref(rows.length), quickCounts: ref(quickFilterCounts(rows, definition, emptyQuery(definition))) });
      return () => h(component, { list });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  return { wrapper, list, router };
}

afterEach(cleanup);

describe("UiQuickFilters", () => {
  it("shows a pressed toggle with a count per chip", async () => {
    const { wrapper } = await setup();
    expect(wrapper.get('[data-testid="quick-failed"]').text()).toBe("Failed (2)");
    expect(wrapper.get('[data-testid="quick-failed"]').attributes("aria-pressed")).toBe("false");
  });

  it("sets its filters on click and clears them on the second click", async () => {
    const { wrapper, list, router } = await setup();
    await wrapper.get('[data-testid="quick-failed"]').trigger("click");
    await flushPromises();
    expect(list.query.filters).toEqual({ status: ["failed"] });
    expect(router.currentRoute.value.query).toEqual({ "f.status": "failed" });
    expect(wrapper.get('[data-testid="quick-failed"]').attributes("aria-pressed")).toBe("true");
    await wrapper.get('[data-testid="quick-failed"]').trigger("click");
    await flushPromises();
    expect(list.query.filters).toEqual({});
  });

  it("supports none and is-not chips", async () => {
    const { wrapper, list } = await setup();
    await wrapper.get('[data-testid="quick-unowned"]').trigger("click");
    expect(list.query.filters).toEqual({ owner: [NONE_VALUE] });
    await wrapper.get('[data-testid="quick-not-ann"]').trigger("click");
    expect(list.query.exclude).toEqual({ owner: ["ann"] });
  });

  it("renders nothing without quick filters", async () => {
    await setup(Chips, { ...definition, quickFilters: [] });
    expect(document.body.querySelector('[data-testid="quick-filters"]')).toBeNull();
  });

  it("sits in the toolbar's find group and has no axe violations", async () => {
    const { wrapper } = await setup(Toolbar);
    expect(wrapper.find('[data-group="find"] [data-testid="quick-filters"]').exists()).toBe(true);
    await wrapper.get('[data-testid="quick-failed"]').trigger("click");
    const results = await axe.run(wrapper.element, axeOptions);
    expect(results.violations).toEqual([]);
  });

  it("offers the none option in the panel", async () => {
    const { wrapper, list } = await setup(Toolbar);
    await wrapper.get(`[data-testid="facet-owner-${NONE_VALUE}"]`).trigger("click");
    expect(list.query.filters).toEqual({ owner: [NONE_VALUE] });
    expect(wrapper.get(`[data-testid="facet-owner-${NONE_VALUE}"]`).text()).toContain("none");
  });
});
