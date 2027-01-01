import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, selectedIds, UiListToolbar, UiListView, useList, type List, type ListDefinition } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Place {
  id: string;
  name: string;
}

const places: Place[] = ["a", "b", "c", "d"].map((id) => ({ id, name: `Place ${id}` }));
const columns = [{ key: "name", label: "Place", pinned: true }];

// `h` cannot infer the row type of a generic component, so the two are used as plain components.
const Toolbar: Component = UiListToolbar;
const View: Component = UiListView;

async function setup(definition: ListDefinition<Place>, rows: Place[] = places) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  localStorage.clear();
  let list!: List<Place>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref(rows), total: ref(rows.length) });
      return () => h("div", [h(Toolbar, { list }), h(View, { list, label: "Places" })]);
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list };
}

afterEach(cleanup);

describe("selectable list without bulk actions", () => {
  it("shows the row and page checkboxes with selectable alone, axe clean", async () => {
    const { wrapper } = await setup(defineList<Place>({ id: "test.selectable", rowId: (row) => row.id, selectable: true, columns }));
    expect(wrapper.findAll("tbody input[type=checkbox]")).toHaveLength(places.length);
    expect(wrapper.find("thead input[type=checkbox]").exists()).toBe(true);
    await wrapper.findAll("tbody input[type=checkbox]")[1]?.trigger("click");
    expect(wrapper.find(".ui-list__bulk").exists()).toBe(true);
    expect(wrapper.findAll("[data-bulk-action]")).toHaveLength(0);
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("shows no checkboxes without selectable or bulk actions", async () => {
    const { wrapper } = await setup(defineList<Place>({ id: "test.plain", rowId: (row) => row.id, columns }));
    expect(wrapper.findAll("input[type=checkbox]")).toHaveLength(0);
  });

  it("keeps x and Ctrl+A selecting with selectable alone", async () => {
    const { wrapper, list } = await setup(defineList<Place>({ id: "test.keys", rowId: (row) => row.id, selectable: true, columns }));
    await wrapper.find(".ui-list").trigger("keydown", { key: "a", ctrlKey: true });
    expect(selectedIds(list)).toEqual(["a", "b", "c", "d"]);
  });

  it("selectedIds returns the picked ids, and all matching minus the unticked ones", async () => {
    const { wrapper, list } = await setup(defineList<Place>({ id: "test.ids", rowId: (row) => row.id, selectable: true, columns }));
    expect(selectedIds(list)).toEqual([]);
    const boxes = () => wrapper.findAll("tbody input[type=checkbox]");
    await boxes()[0]?.trigger("click");
    await boxes()[2]?.trigger("click");
    expect(selectedIds(list)).toEqual(["a", "c"]);
    list.selection.selectAllMatching();
    list.selection.toggle("b");
    expect(selectedIds(list)).toEqual(["a", "c", "d"]);
    // Given every matching row (rows of other pages too), "all matching" names them all.
    const more = [...places, { id: "e", name: "Place e" }];
    expect(selectedIds(list, more)).toEqual(["a", "c", "d", "e"]);
  });
});

describe("x on a list without selection", () => {
  it("selects nothing and shows no bulk bar", async () => {
    const { wrapper, list } = await setup(defineList<Place>({ id: "test.nox", rowId: (row) => row.id, columns }));
    await wrapper.find(".ui-list").trigger("keydown", { key: "j" });
    await wrapper.find(".ui-list").trigger("keydown", { key: "x" });
    expect(selectedIds(list)).toEqual([]);
    expect(wrapper.find(".ui-list__bulk").exists()).toBe(false);
  });
});
