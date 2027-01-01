// The map and table+map layouts: the map slot contract, highlight in both directions, the phone tabs. Synthetic data.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiListToolbar, UiListView, useList, type List } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Place {
  id: string;
  name: string;
}

const places: Place[] = [
  { id: "1", name: "Alpha" },
  { id: "2", name: "Beta" },
];
const definition = defineList<Place>({
  id: "test.map",
  rowId: (row) => row.id,
  map: true,
  columns: [{ key: "name", label: "Name", pinned: true }],
});

const Toolbar: Component = UiListToolbar;
const View: Component = UiListView;

async function setup(view: "map" | "table+map" | "table") {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  localStorage.clear();
  let list!: List<Place>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref(places), total: ref(2), error: ref<unknown>(null) });
      list.prefs.view = view;
      return () =>
        h("div", [
          h(Toolbar, { list }),
          h(View, { list, label: "Places" }, {
            map: (slot: { rows: Place[]; activeId: string | null; hoveredId: string | null; select: (id: string | null) => void; hover: (id: string | null) => void }) =>
              h("ul", { "aria-label": "Markers" }, slot.rows.map((row) =>
                h("li", { key: row.id }, h("button", {
                  type: "button",
                  "data-marker": row.id,
                  "data-active": String(slot.activeId === row.id),
                  "data-hovered": String(slot.hoveredId === row.id),
                  onClick: () => slot.select(row.id),
                  onMouseenter: () => slot.hover(row.id),
                }, row.name))),
              ),
          }),
        ]);
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list };
}

afterEach(cleanup);

describe("map layouts", () => {
  for (const view of ["map", "table+map"] as const) {
    it(`${view}: the list and the map slot render, without axe violations`, async () => {
      const { wrapper } = await setup(view);
      expect(wrapper.find(".ui-list__map").exists()).toBe(true);
      expect(wrapper.find("table").exists()).toBe(view === "table+map");
      expect(wrapper.findAll("[data-marker]")).toHaveLength(2);
      const result = await axe.run(wrapper.element as HTMLElement, axeOptions);
      expect(result.violations).toEqual([]);
    });
  }

  it("a row click highlights the marker and a marker click highlights the row", async () => {
    const { wrapper } = await setup("table+map");
    await wrapper.findAll("tbody tr")[1]?.trigger("click");
    expect(wrapper.find('[data-marker="2"]').attributes("data-active")).toBe("true");
    await wrapper.find('[data-marker="1"]').trigger("click");
    expect(wrapper.findAll("tbody tr")[0]?.attributes("data-active")).toBe("true");
    expect(wrapper.findAll("tbody tr")[1]?.attributes("data-active")).toBe("false");
  });

  it("row hover reaches the marker and marker hover reaches the row", async () => {
    const { wrapper } = await setup("map");
    await wrapper.findAll(".ui-list__card")[0]?.trigger("mouseenter");
    expect(wrapper.find('[data-marker="1"]').attributes("data-hovered")).toBe("true");
    await wrapper.find('[data-marker="2"]').trigger("mouseenter");
    expect(wrapper.findAll(".ui-list__card")[1]?.attributes("data-hovered")).toBe("true");
  });

  it("the phone tabs switch the pane", async () => {
    const { wrapper } = await setup("map");
    const tabs = wrapper.findAll(".ui-list__panetabs button");
    expect(tabs[0]?.attributes("aria-pressed")).toBe("true");
    await tabs[1]?.trigger("click");
    expect(wrapper.find(".ui-list--map").attributes("data-pane")).toBe("map");
  });

  it("the layout menu offers the map layouts only with definition.map, and no map without them", async () => {
    const { wrapper } = await setup("table");
    expect(wrapper.text()).toContain("Table and map");
    expect(wrapper.find(".ui-list__map").exists()).toBe(false);
  });
});

describe("map layouts without rows", () => {
  it("shows the list pane, with its message, when the side tab's rows are gone", async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
    await router.push("/");
    localStorage.clear();
    const rows = ref(places);
    const total = ref(2);
    let list!: List<Place>;
    const Host = defineComponent({
      setup() {
        list = useList(definition, { rows, total });
        list.prefs.view = "map";
        return () => h(View, { list, label: "Places" });
      },
    });
    const wrapper = mountAttached(Host, { global: { plugins: [router] } });
    await flushPromises();
    await wrapper.findAll(".ui-list__panetabs button")[1]?.trigger("click");
    expect(wrapper.get(".ui-list").attributes("data-pane")).toBe("map");
    rows.value = [];
    total.value = 0;
    await flushPromises();
    expect(list.status.value).toBe("empty");
    expect(wrapper.get(".ui-list").attributes("data-pane")).toBe("list");
  });
});
