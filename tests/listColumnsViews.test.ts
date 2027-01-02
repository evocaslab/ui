// Column order, saved-view layout and the "modified" marker. Synthetic data.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiListToolbar, UiListView, useList, useListPrefs, type List } from "../src";
import { orderedColumns } from "../src/lists/useList";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
  a: string;
  b: string;
  c: string;
}

const rows: Row[] = [{ id: "1", a: "A1", b: "B1", c: "C1" }];
const definition = defineList<Row>({
  id: "test.columns",
  rowId: (row) => row.id,
  columns: [
    { key: "a", label: "Alpha", pinned: true },
    { key: "b", label: "Beta" },
    { key: "c", label: "Gamma" },
  ],
});
const Toolbar: Component = UiListToolbar;
const View: Component = UiListView;

afterEach(cleanup);

async function setup() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  localStorage.clear();
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref(rows), total: ref(1), error: ref<unknown>(null) });
      return () => h("div", [h(Toolbar, { list }), h(View, { list, label: "Rows" })]);
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list };
}

const keys = (list: List<Row>): string[] => list.visibleColumns.value.map((column) => column.key);

describe("column order", () => {
  it("keeps pinned columns first and orders the rest, unlisted keys last", () => {
    expect(orderedColumns(definition, []).map((column) => column.key)).toEqual(["a", "b", "c"]);
    expect(orderedColumns(definition, ["c", "b"]).map((column) => column.key)).toEqual(["a", "c", "b"]);
    expect(orderedColumns(definition, ["c"]).map((column) => column.key)).toEqual(["a", "c", "b"]);
  });

  it("the up and down buttons reorder the columns, and the ends are disabled", async () => {
    const { wrapper, list } = await setup();
    const up = wrapper.findAll("[data-column-up]");
    const down = wrapper.findAll("[data-column-down]");
    expect(up[0]?.attributes("aria-disabled")).toBe("true");
    expect(down[1]?.attributes("aria-disabled")).toBe("true");
    await up[1]?.trigger("click");
    expect(keys(list)).toEqual(["a", "c", "b"]);
    expect(wrapper.findAll("thead th").map((th) => th.text())).toEqual(["Alpha", "Gamma", "Beta"]);
  });

  it("is remembered in this browser", async () => {
    const { wrapper } = await setup();
    await wrapper.findAll("[data-column-up]")[1]?.trigger("click");
    await flushPromises();
    expect(JSON.parse(localStorage.getItem("ui.list.prefs.v1.test.columns") ?? "{}").order).toEqual(["c", "b"]);
  });
});

describe("column widths", () => {
  it("a width box sets the header width, clamps it, and clearing it goes back to automatic", async () => {
    const { wrapper, list } = await setup();
    const boxes = wrapper.findAll<HTMLInputElement>("[data-column-width]");
    await boxes[0]?.setValue("200");
    await boxes[0]?.trigger("change");
    expect(list.prefs.widths).toEqual({ b: 200 });
    expect(wrapper.findAll("thead th")[1]?.attributes("style")).toContain("width: 200px");
    await boxes[0]?.setValue("5");
    await boxes[0]?.trigger("change");
    expect(list.prefs.widths).toEqual({ b: 60 });
    await boxes[0]?.setValue("");
    await boxes[0]?.trigger("change");
    expect(list.prefs.widths).toEqual({});
    expect(wrapper.findAll("thead th")[1]?.attributes("style")).toBeUndefined();
  });

  it("is remembered in this browser; unknown columns and bad values are dropped on read", async () => {
    localStorage.setItem("ui.list.prefs.v1.test.columns", JSON.stringify({ widths: { b: 123.4, zzz: 100, c: "x", a: 99999 } }));
    expect(useListPrefs(definition).widths).toEqual({ b: 123, a: 600 });
  });

  it("a saved view keeps the widths and a view without them does not show as modified", async () => {
    const { list } = await setup();
    list.prefs.widths = { b: 150 };
    list.views.save("wide", list.query);
    list.prefs.widths = {};
    await flushPromises();
    expect(list.modified.value).toBe(true);
    list.applyView("wide");
    expect(list.prefs.widths).toEqual({ b: 150 });
    expect(list.modified.value).toBe(false);

    list.views.views.value = [{ name: "old", query: { q: "", sort: null, filters: {} }, layout: { view: "table", hidden: [], order: [] } }];
    list.prefs.view = "table";
    list.prefs.widths = {};
    list.applyView("old");
    await flushPromises();
    expect(list.modified.value).toBe(false);
  });
});

describe("saved view changes", () => {
  it("reports a changed second sort level as sort, not filters", async () => {
    const { list } = await setup();
    list.views.save("sorted", list.query);
    await flushPromises();
    list.query.then = [{ key: "b", direction: "desc" }];
    await flushPromises();
    expect(list.changes.value).toEqual(["sort"]);
  });
});

describe("saved view layout", () => {
  it("keeps the layout, applies it, and shows modified with update view", async () => {
    const { wrapper, list } = await setup();
    list.prefs.view = "cards";
    list.prefs.hidden = ["b"];
    list.prefs.order = ["c", "b"];
    list.views.save("mine", list.query);
    await flushPromises();
    expect(list.activeView.value).toBe("mine");
    expect(list.modified.value).toBe(false);
    expect(wrapper.find("[data-modified]").exists()).toBe(false);

    list.prefs.view = "table";
    list.prefs.hidden = [];
    list.prefs.order = [];
    await flushPromises();
    expect(list.modified.value).toBe(true);
    expect(wrapper.get("[data-modified]").text()).toContain("mine");
    expect(list.changes.value).toEqual(["layout"]);
    expect(wrapper.get("[data-modified-changes]").text()).toContain("layout");
    await wrapper.get("[data-modified-revert]").trigger("click");
    await flushPromises();
    expect(list.modified.value).toBe(false);
    expect(list.prefs.view).toBe("cards");
    list.prefs.view = "table";
    list.prefs.hidden = [];
    list.prefs.order = [];
    await flushPromises();

    list.applyView("mine");
    await flushPromises();
    expect(list.prefs.view).toBe("cards");
    expect(list.prefs.hidden).toEqual(["b"]);
    expect(list.prefs.order).toEqual(["c", "b"]);
    expect(list.modified.value).toBe(false);

    list.query.q = "x";
    await flushPromises();
    expect(list.modified.value).toBe(true);
    await wrapper.get("[data-modified-update]").trigger("click");
    await flushPromises();
    expect(list.modified.value).toBe(false);
    expect(list.views.query("mine")?.q).toBe("x");
  });

  it("a view saved without a layout leaves the layout alone", async () => {
    const { list } = await setup();
    localStorage.setItem("ui.list.views.v1.test.columns", JSON.stringify([{ name: "old", query: { q: "", sort: null, filters: {} } }]));
    list.views.views.value = [{ name: "old", query: { q: "", sort: null, filters: {} } }];
    list.prefs.view = "cards";
    list.applyView("old");
    expect(list.prefs.view).toBe("cards");
    expect(list.modified.value).toBe(false);
  });

  it("has no axe violations with the column mover and the marker", async () => {
    const { wrapper, list } = await setup();
    list.views.save("mine", list.query);
    list.query.q = "x";
    await flushPromises();
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });
});
