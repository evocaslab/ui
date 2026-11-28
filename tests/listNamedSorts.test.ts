// Named sort orders (`definition.sorts`): server orders beside the column sorts, `sort=<key>` in the URL (B-261126-list-named-sorts).
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, emptyQuery, queryFromUrl, queryToUrl, UiViewMenu, useList, type List, type ListDefinition } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
}

const SORTS = [
  { key: "priority", label: "Priority" },
  { key: "newest", label: "Newest first" },
  { key: "oldest", label: "Oldest first" },
];

const definition = defineList<Row>({
  id: "test.namedsorts",
  rowId: (row) => row.id,
  columns: [
    { key: "name", label: "Name", sortable: true },
    { key: "age", label: "Age", sortable: true },
  ],
  sorts: SORTS,
  defaultSort: { key: "priority", direction: "asc" },
});

describe("named sorts in the URL", () => {
  it("round-trips ?sort=newest", () => {
    const query = queryFromUrl(definition, { sort: "newest" });
    expect(query.sort).toEqual({ key: "newest", direction: "asc" });
    expect(query.then).toBeUndefined();
    expect(queryToUrl(definition, query)).toEqual({ sort: "newest" });
  });

  it("writes nothing for the default named order", () => {
    expect(queryToUrl(definition, emptyQuery(definition))).toEqual({});
    expect(queryFromUrl(definition, {}).sort).toEqual({ key: "priority", direction: "asc" });
  });

  it("falls back to the default for an unknown name or a `-` prefix on a named key", () => {
    expect(queryFromUrl(definition, { sort: "fastest" }).sort).toEqual({ key: "priority", direction: "asc" });
    expect(queryFromUrl(definition, { sort: "-newest" }).sort).toEqual({ key: "priority", direction: "asc" });
  });

  it("never writes a `-` prefix or levels for a named order", () => {
    const query = { ...emptyQuery(definition), sort: { key: "oldest", direction: "desc" as const }, then: [{ key: "age", direction: "asc" as const }] };
    expect(queryToUrl(definition, query)).toEqual({ sort: "oldest" });
  });

  it("keeps column sorts and their levels unchanged", () => {
    const query = queryFromUrl(definition, { sort: "name,-age" });
    expect(query.sort).toEqual({ key: "name", direction: "asc" });
    expect(query.then).toEqual([{ key: "age", direction: "desc" }]);
    expect(queryToUrl(definition, query)).toEqual({ sort: "name,-age" });
  });

  it("writes an empty sort when cleared against a named default", () => {
    const query = { ...emptyQuery(definition), sort: null };
    expect(queryToUrl(definition, query)).toEqual({ sort: "" });
    expect(queryFromUrl(definition, { sort: "" }).sort).toBeNull();
  });

  it("works with a column default too", () => {
    const columnDefault: ListDefinition<Row> = { ...definition, defaultSort: { key: "name", direction: "asc" } };
    expect(queryToUrl(columnDefault, { ...emptyQuery(columnDefault), sort: { key: "newest", direction: "asc" } })).toEqual({ sort: "newest" });
    expect(queryToUrl(columnDefault, emptyQuery(columnDefault))).toEqual({});
  });
});

async function setup(view: "table" | "cards") {
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }));
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  localStorage.clear();
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) });
      list.prefs.view = view;
      return () => h(UiViewMenu as object, { list });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list, router };
}

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

describe("named sorts in the View menu", () => {
  it("lists the named orders by label before the columns, also in a table", async () => {
    const { wrapper } = await setup("table");
    const options = wrapper.findAll("[data-sort-menu] option");
    expect(options.map((option) => option.attributes("value"))).toEqual(["", "priority", "newest", "oldest", "name", "age"]);
    expect(wrapper.findAll("[data-named-sort]").map((option) => option.text())).toEqual(["Priority", "Newest first", "Oldest first"]);
  });

  it("sets a named order from the keyboard-reachable select, without a direction button", async () => {
    const { wrapper, list, router } = await setup("cards");
    const select = wrapper.get<HTMLSelectElement>("[data-sort-menu] select");
    select.element.focus();
    expect(document.activeElement).toBe(select.element);
    expect(select.attributes("tabindex")).toBeUndefined();
    expect(select.attributes("aria-label")).toBe("Sort by");
    await select.setValue("newest");
    await flushPromises();
    expect(list.query.sort).toEqual({ key: "newest", direction: "asc" });
    expect(list.query.then).toBeUndefined();
    expect(router.currentRoute.value.query.sort).toBe("newest");
    expect(wrapper.find("[data-sort-flip]").exists()).toBe(false);
    await select.setValue("name");
    expect(list.query.sort).toEqual({ key: "name", direction: "asc" });
    expect(wrapper.find("[data-sort-flip]").exists()).toBe(true);
  });

  it("leaves header sorting alone: a click sorts by the column, shift-click starts levels without the named order", async () => {
    const { list } = await setup("table");
    list.toggleSort("name");
    expect(list.query.sort).toEqual({ key: "name", direction: "asc" });
    list.query.sort = { key: "newest", direction: "asc" };
    list.addSort("age");
    expect(list.query.sort).toEqual({ key: "age", direction: "asc" });
    expect(list.query.then).toBeUndefined();
  });

  it("has no axe violations with named orders", async () => {
    const { wrapper } = await setup("cards");
    const results = await axe.run(wrapper.element, axeOptions);
    expect(results.violations).toEqual([]);
  });
});
