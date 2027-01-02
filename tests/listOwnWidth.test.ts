// The list reads its own box, not the window: hairline rows in a narrow box, extra columns from a width, and the map beside the
// rows only when both fit. jsdom lays nothing out, so the box width and the ResizeObserver are stubbed.
import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiListView, UiViewMenu, useList, type List } from "../src";
import { cleanup, mountAttached } from "./helpers";

interface Job {
  id: string;
  name: string;
  owner: string;
}

const definition = defineList<Job>({
  id: "test.ownwidth",
  rowId: (row) => row.id,
  map: true,
  columns: [
    { key: "name", label: "Name", pinned: true, sortable: true },
    { key: "owner", label: "Owner", fromWidth: 900 },
  ],
});

const View: Component = UiListView;
const Menu: Component = UiViewMenu;

let boxWidth = 1200;
const resizes: (() => void)[] = [];
const originalObserver = globalThis.ResizeObserver;
const originalWidth = Object.getOwnPropertyDescriptor(Element.prototype, "clientWidth");

beforeEach(() => {
  boxWidth = 1200;
  resizes.length = 0;
  localStorage.clear();
  Object.defineProperty(Element.prototype, "clientWidth", { configurable: true, get: () => boxWidth });
  globalThis.ResizeObserver = class implements ResizeObserver {
    constructor(callback: ResizeObserverCallback) {
      resizes.push(() => {
        callback([], this);
      });
    }
    observe(): void {
      // The test calls the callback itself.
    }
    unobserve(): void {
      // Nothing observed.
    }
    disconnect(): void {
      // Nothing to release.
    }
  };
});

afterEach(() => {
  cleanup();
  globalThis.ResizeObserver = originalObserver;
  if (originalWidth) Object.defineProperty(Element.prototype, "clientWidth", originalWidth);
});

async function resize(width: number): Promise<void> {
  boxWidth = width;
  for (const call of resizes) call();
  await flushPromises();
}

async function setup(view: "table" | "table+map", slots: Record<string, () => unknown> = {}) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  let list!: List<Job>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([{ id: "1", name: "Alpha", owner: "Kim" }]), total: ref(1) });
      list.prefs.view = view;
      return () => h("div", [h(Menu, { list }), h(View, { list, label: "Jobs" }, { map: () => h("p", "the map"), ...slots })]);
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list };
}

describe("the list reads its own width", () => {
  it("shows a table as rows in a narrow box, with a sort control, and the table again in a wide one", async () => {
    const { wrapper } = await setup("table");
    expect(wrapper.find("table").exists()).toBe(true);
    await resize(500);
    expect(wrapper.find("table").exists()).toBe(false);
    expect(wrapper.find(".ui-list__rows").text()).toContain("Kim");
    expect(wrapper.find('select option[value="name"]').exists()).toBe(true);
    await resize(1200);
    expect(wrapper.find("table").exists()).toBe(true);
  });

  it("keeps the app's own cards in a narrow box, unless it fills the row slot too", async () => {
    const own = await setup("table", { card: () => h("p", "own card") });
    await resize(500);
    expect(own.wrapper.find(".ui-list__cards").text()).toContain("own card");
    expect(own.wrapper.find(".ui-list__rows").exists()).toBe(false);
    cleanup();
    resizes.length = 0;
    const both = await setup("table", { card: () => h("p", "own card"), row: () => h("p", "own row") });
    await resize(500);
    expect(both.wrapper.find(".ui-list__rows").text()).toContain("own row");
    expect(both.wrapper.find(".ui-list__cards").exists()).toBe(false);
  });

  it("shows a column only from its width", async () => {
    const { wrapper } = await setup("table");
    expect(wrapper.findAll("thead th").map((cell) => cell.text())).toEqual([expect.stringContaining("Name"), "Owner"]);
    await resize(700);
    expect(wrapper.findAll("thead th")).toHaveLength(1);
    expect(wrapper.findAll("tbody td")).toHaveLength(1);
  });

  it("stands the map beside the rows only when both fit the box, else as tabs", async () => {
    const { wrapper } = await setup("table+map");
    expect(wrapper.find(".ui-split").attributes("data-split")).toBe("true");
    expect(wrapper.find(".ui-list__panetabs").isVisible()).toBe(false);
    await resize(700);
    expect(wrapper.find(".ui-split").attributes("data-split")).toBe("false");
    expect(wrapper.find(".ui-list__panetabs").isVisible()).toBe(true);
    expect(wrapper.find(".ui-list__map").isVisible()).toBe(false);
    await wrapper.findAll(".ui-list__panetabs button")[1]?.trigger("click");
    expect(wrapper.find(".ui-list__map").isVisible()).toBe(true);
  });
});
