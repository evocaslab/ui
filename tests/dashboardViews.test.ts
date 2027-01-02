// Saved views as dashboard tiles: added from the views menu, total or top rows, a removed view, reset.
import { flushPromises, type VueWrapper } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { computed, defineComponent, h, provide, type Component } from "vue";

import {
  applyListQuery,
  browserDashboardStore,
  browserSavedViewsStore,
  dashboardTarget,
  dashboardViews,
  defineList,
  UiDashboard,
  uiDashboardTargetKey,
  UiSavedViewsMenu,
  useClientList,
  useDashboard,
  type DashboardDefinition,
  type ListQuery,
  type SavedDashboard,
} from "../src";
import { viewTile, viewTileId } from "../src/dashboard/viewTiles";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Order {
  id: string;
  title: string;
  status: string;
}

const orders: Order[] = Array.from({ length: 12 }, (_, at) => ({ id: String(at), title: `Order ${String(at)}`, status: at % 3 === 0 ? "new" : "sent" }));
const orderList = defineList<Order>({
  id: "shop.orders",
  rowId: (order) => order.id,
  columns: [
    { key: "title", label: "Order", sortable: true, pinned: true },
    { key: "status", label: "Status", sortable: true },
  ],
  filters: [{ key: "status", label: "Status", kind: "multi", options: ["new", "sent"].map((value) => ({ value, label: value })) }],
});

const views = browserSavedViewsStore();
const asked: ListQuery[] = [];
const orderViews = dashboardViews({
  definition: orderList,
  label: "Orders",
  store: views,
  source: (query) => {
    asked.push(query.value);
    const found = computed(() => applyListQuery(orders, orderList, query.value));
    return { rows: computed(() => found.value.rows), total: computed(() => found.value.total) };
  },
});
const definition: DashboardDefinition = { id: "shop", widgets: [{ id: "note", title: "Note", kind: "block", sizes: ["m"], size: "m" }] };
const KEY = "ui.dashboard.v1.shop";
const stored = (): SavedDashboard[] => JSON.parse(localStorage.getItem(KEY) ?? "[]") as SavedDashboard[];
const items = (): string[] => (stored()[0]?.layout.items ?? []).map((item) => item.id);
const NEW_COUNT = "view:count:shop.orders/New ones";
const NEW_ROWS = "view:rows:shop.orders/New ones";

const ListPage = defineComponent(() => {
  provide(uiDashboardTargetKey, dashboardTarget(definition, { views: [orderViews] }));
  const list = useClientList(orderList, orders, { viewsStore: views });
  return () =>
    h("div", [
      h("button", { type: "button", onClick: () => { list.query.filters = { status: ["new"] }; list.views.save("New ones", list.query); list.applyView("New ones"); } }, "prepare"),
      h(UiSavedViewsMenu as Component, { list }), // reason: h() cannot type a generic component
    ]);
});

const Desk = defineComponent(() => {
  const dashboard = useDashboard(definition, { views: [orderViews] });
  return () => h(UiDashboard, { definition, dashboard, label: "Desk" }, { note: () => h("p", "note") });
});

beforeEach(() => {
  localStorage.clear();
  asked.length = 0;
});
afterEach(() => cleanup());

async function click(wrapper: VueWrapper, selector: string): Promise<void> {
  await wrapper.get(selector).trigger("click");
  await flushPromises();
}

/** The list page: save the view "New ones", apply it and add it to the dashboard. */
async function add(...shows: ("count" | "rows")[]): Promise<void> {
  const page = mountAttached(ListPage);
  await flushPromises();
  await click(page, "button");
  for (const show of shows) await click(page, `[data-dashboard-add="${show}"]`);
  page.unmount();
}

async function desk() {
  const wrapper = mountAttached(Desk);
  await flushPromises();
  return wrapper;
}

const shown = (wrapper: VueWrapper): string[] => wrapper.findAll("li[data-widget]").map((li) => li.attributes("data-widget") ?? "");

describe("a saved view as a dashboard tile", () => {
  it("reads only its own ids, also when the view's name holds a slash", () => {
    expect(viewTile(viewTileId("rows", "shop.orders", "a/b"), [orderViews])).toMatchObject({ show: "rows", name: "a/b" });
    expect(viewTile("view:rows:other/a", [orderViews])).toBeUndefined();
    expect(viewTile("note", [orderViews])).toBeUndefined();
  });

  it("offers no button without an applied view", async () => {
    const page = mountAttached(ListPage);
    await flushPromises();
    expect(page.find("[data-dashboard-add]").exists()).toBe(false);
  });

  it("is added from the views menu as its total, and reopens with the view's filter", async () => {
    await add("count");
    expect(items()).toEqual(["note", NEW_COUNT]);
    const wrapper = await desk();
    expect(shown(wrapper)).toEqual(["note", NEW_COUNT]);
    expect(wrapper.get("[data-widget-total] [aria-hidden]").text()).toBe("4");
    expect(asked.at(-1)).toMatchObject({ filters: { status: ["new"] }, size: 0 });
    expect(wrapper.findAll(".ui-list-widget__name")).toHaveLength(0);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });

  it("has one tile per view: adding it with rows replaces the total, and adding again changes nothing", async () => {
    await add("count", "rows", "rows");
    expect(items()).toEqual(["note", NEW_ROWS]);
    const wrapper = await desk();
    expect(wrapper.findAll(".ui-list-widget__name").map((name) => name.text())).toEqual(["Order 0", "Order 3", "Order 6", "Order 9"]);
  });

  it("leaves a note for a removed view", async () => {
    await add("count");
    localStorage.removeItem("ui.list.views.v1.shop.orders");
    const wrapper = await desk();
    expect(wrapper.text()).toContain("The view “New ones” was removed.");
    expect(asked).toHaveLength(0);
  });

  it("is offered again after Reset, and keeps its place in storage for an app that does not give the list", async () => {
    await add("count");
    const wrapper = await desk();
    await click(wrapper, '[data-act="edit"]');
    await click(wrapper, '[data-act="reset"]');
    expect(shown(wrapper)).toEqual(["note"]);
    await click(wrapper, `[data-act="add"][data-for="${NEW_COUNT}"]`);
    expect(shown(wrapper)).toEqual(["note", NEW_COUNT]);
    await click(wrapper, '[data-act="save"]');
    expect(items()).toEqual(["note", NEW_COUNT]);
    wrapper.unmount();

    const without = defineComponent(() => {
      const dashboard = useDashboard(definition, { store: browserDashboardStore() });
      return () => h(UiDashboard, { definition, dashboard, label: "Desk" });
    });
    const plain = mountAttached(without);
    await flushPromises();
    expect(shown(plain)).toEqual(["note"]);
    expect(plain.text()).toContain("Some saved widgets are not available.");
  });
});
