import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, queryFromUrl, queryToUrl, UiListView, UiViewMenu, useList, type List, type ListDefinition } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

// B-261126-list-panes-in-url: the layout as an opt-in URL key, and an app view as a side pane beside the table.

interface Task {
  id: string;
  title: string;
}

const tasks: Task[] = [
  { id: "1", title: "Alpha" },
  { id: "2", title: "Beta" },
];
const plain = defineList<Task>({
  id: "test.layout.plain",
  rowId: (row) => row.id,
  columns: [{ key: "title", label: "Title" }],
  views: [{ id: "split", label: "Details", pane: true }],
});
const inUrl = defineList<Task>({ ...plain, id: "test.layout.url", urlView: { key: "view" } });

// `h` cannot infer the row type of a generic component, so they are used as plain components.
const Menu: Component = UiViewMenu;
const View: Component = UiListView;

async function mountList(definition: ListDefinition<Task>, url: string) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(url);
  let list!: List<Task>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref(tasks), total: ref(tasks.length), error: ref(null) });
      return () =>
        h("div", [
          h(Menu, { list }),
          h(View, { list, label: "Tasks" }, { "view-split": ({ activeId }: { activeId: string | null }) => [h("p", { "data-pane-active": activeId ?? "" }, `Row ${activeId ?? "none"}`)] }),
        ]);
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { router, list, wrapper };
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("layout in the URL (urlView)", () => {
  it("reads a known layout and writes it back; an unknown one is dropped", () => {
    expect(queryToUrl(inUrl, queryFromUrl(inUrl, { view: "cards" }))).toEqual({ view: "cards" });
    expect(queryFromUrl(inUrl, { view: "split" }).view).toBe("split");
    expect(queryFromUrl(inUrl, { view: "nope" }).view).toBeUndefined();
    expect(queryFromUrl(inUrl, { view: "map" }).view).toBeUndefined();
  });

  it("`?view=cards` opens cards over the remembered layout and keeps it in the URL", async () => {
    localStorage.setItem("ui.list.prefs.v1.test.layout.url", JSON.stringify({ view: "split" }));
    const { router, list, wrapper } = await mountList(inUrl, "/?view=cards");
    expect(list.view.value).toBe("cards");
    expect(list.prefs.view).toBe("split");
    expect(wrapper.find(".ui-list").attributes("data-layout")).toBe("cards");
    list.query.q = "a";
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ view: "cards", q: "a" });
  });

  it("the remembered layout applies without the key and is never written", async () => {
    localStorage.setItem("ui.list.prefs.v1.test.layout.url", JSON.stringify({ view: "cards" }));
    const { router, list } = await mountList(inUrl, "/");
    expect(list.view.value).toBe("cards");
    list.query.q = "a";
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ q: "a" });
  });

  it("an unknown value falls back to the remembered layout", async () => {
    localStorage.setItem("ui.list.prefs.v1.test.layout.url", JSON.stringify({ view: "cards" }));
    const { list } = await mountList(inUrl, "/?view=nope");
    expect(list.view.value).toBe("cards");
  });

  it("choosing a layout in the View menu writes the key and remembers it", async () => {
    const { router, list, wrapper } = await mountList(inUrl, "/");
    await wrapper.get('[data-group="layout"] [data-view="split"]').trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ view: "split" });
    expect(list.prefs.view).toBe("split");
  });

  it("the width default picks the first layout of a visitor with none remembered", async () => {
    const byWidth = defineList<Task>({ ...inUrl, id: "test.layout.width", urlView: { key: "view", default: (width) => (width < 100_000 ? "cards" : "table") } });
    const { router, list } = await mountList(byWidth, "/");
    expect(list.view.value).toBe("cards");
    expect(router.currentRoute.value.query).toEqual({});
  });

  it("without the option the page's own `view=` key is neither read nor written", async () => {
    const { router, list, wrapper } = await mountList(plain, "/?view=cards");
    expect(list.view.value).toBe("table");
    await wrapper.get('[data-group="layout"] [data-view="split"]').trigger("click");
    list.query.q = "a";
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ view: "cards", q: "a" });
    expect(list.prefs.view).toBe("split");
  });
});

describe("side pane (views[].pane)", () => {
  it("renders the table and the view's slot beside it; a row click reaches the pane", async () => {
    const { wrapper } = await mountList(inUrl, "/?view=split");
    expect(wrapper.find(".ui-list").classes()).toContain("ui-list--split");
    expect(wrapper.findAll("tbody .ui-list__row")).toHaveLength(2);
    const pane = wrapper.get('[role="region"][aria-label="Details"]');
    expect(pane.text()).toBe("Row none");
    await wrapper.findAll("tbody .ui-list__row")[1]?.trigger("click");
    expect(pane.get("[data-pane-active]").attributes("data-pane-active")).toBe("2");
  });

  it("the pane tabs are buttons named after the view, and switching keeps focus on them", async () => {
    const { wrapper } = await mountList(inUrl, "/?view=split");
    const tabs = wrapper.findAll(".ui-list__panetabs button");
    expect(tabs.map((tab) => tab.text())).toEqual(["List", "Details"]);
    const second = tabs[1];
    if (second === undefined) throw new Error("no pane tab");
    (second.element as HTMLButtonElement).focus();
    await second.trigger("click");
    expect(second.attributes("aria-pressed")).toBe("true");
    expect(wrapper.get(".ui-list").attributes("data-pane")).toBe("pane");
    expect(document.activeElement).toBe(second.element);
  });

  it("has no axe violations", async () => {
    const { wrapper } = await mountList(inUrl, "/?view=split");
    const result = await axe.run(wrapper.element as HTMLElement, axeOptions);
    expect(result.violations).toEqual([]);
  });
});
