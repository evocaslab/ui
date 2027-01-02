import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import {
  applyViewPin,
  defineList,
  parseViewPin,
  type Pins,
  type PinsStore,
  UiListToolbar,
  UiSavedViewsMenu,
  useList,
  usePins,
  viewPinAccess,
  viewPinLocation,
  type List,
} from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

interface Row {
  id: string;
}

const definition = defineList<Row>({
  id: "test.pins",
  rowId: (row) => row.id,
  columns: [{ key: "id", label: "Id", pinned: true }],
  filters: [{ key: "status", label: "Status", kind: "select", options: [{ value: "open", label: "Open" }] }],
});

function memoryStore(locations: string[] = []): PinsStore {
  let saved = locations.map((location) => ({ location }));
  return {
    read: () => saved,
    write: (list) => {
      saved = [...list];
    },
  };
}

async function setup(component: Component, pins?: Pins) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  localStorage.clear();
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) });
      return () => h(component, { list, pins });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list };
}

describe("view pins", () => {
  it("encodes a view pin and parses it back, a '/' in the name included", () => {
    const location = viewPinLocation("orders.list", "Late / urgent");
    expect(location).toBe("view:orders.list/Late%20%2F%20urgent");
    expect(parseViewPin(location)).toEqual({ list: "orders.list", name: "Late / urgent" });
    expect(parseViewPin("orders?view=board")).toBeNull();
    expect(parseViewPin("view:orders.list/")).toBeNull();
    expect(parseViewPin("view:/name")).toBeNull();
    expect(parseViewPin("view:orders/%E0%A4%A")).toBeNull();
  });

  it("applying a view pin applies the saved view; a removed view is gone and applies nothing", async () => {
    const { list } = await setup(UiSavedViewsMenu, usePins(memoryStore()));
    list.setFilter("status", ["open"]);
    list.views.save("Open", list.query);
    list.clearFilters();
    const pin = viewPinLocation("test.pins", "Open");
    expect(viewPinAccess(pin, "test.pins", list.views)).toBe("ok");
    expect(applyViewPin(pin, list)).toBe(true);
    expect(list.query.filters.status).toEqual(["open"]);
    expect(viewPinAccess(pin, "other.list", list.views)).toBeUndefined();
    expect(applyViewPin(viewPinLocation("other.list", "Open"), list)).toBe(false);
    list.views.remove("Open");
    expect(viewPinAccess(pin, "test.pins", list.views)).toBe("gone");
    expect(applyViewPin(pin, list)).toBe(false);
  });

  it("the saved views menu pins and unpins a view by name, never by its filters, and passes axe", async () => {
    const pins = usePins(memoryStore());
    const { wrapper, list } = await setup(UiSavedViewsMenu, pins);
    list.setFilter("status", ["open"]);
    list.views.save("Open", list.query);
    await flushPromises();
    const button = wrapper.get("[data-view-pin] button");
    expect(button.attributes("aria-label")).toBe("Pin view Open");
    expect(button.attributes("aria-pressed")).toBe("false");
    await button.trigger("click");
    await flushPromises();
    expect(pins.pins.value.map((pin) => pin.location)).toEqual(["view:test.pins/Open"]);
    expect(wrapper.get("[data-view-pin] button").attributes("aria-label")).toBe("Unpin view Open");
    const results = await axe.run(wrapper.element, axeOptions);
    expect(results.violations).toEqual([]);
    await wrapper.get("[data-view-pin] button").trigger("click");
    await flushPromises();
    expect(pins.pins.value).toEqual([]);
  });

  it("'Save view and pin' saves the current query as a view and pins it", async () => {
    const pins = usePins(memoryStore());
    const { wrapper, list } = await setup(UiSavedViewsMenu, pins);
    list.setFilter("status", ["open"]);
    await flushPromises();
    await wrapper.get("[data-save-open]").trigger("click");
    await wrapper.get("form input").setValue("  Open work ");
    await wrapper.get("[data-save-pin]").setValue(true);
    expect(wrapper.get("form button[type=submit]").text()).toBe("Save view and pin");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(list.views.query("Open work")?.filters.status).toEqual(["open"]);
    expect(pins.pins.value.map((pin) => pin.location)).toEqual(["view:test.pins/Open%20work"]);
  });

  it("when the pins are full the pin button stays focusable and its tooltip says why; Save and pin is off", async () => {
    const pins = usePins(memoryStore(["reports"]), { max: 1 });
    const { wrapper, list } = await setup(UiSavedViewsMenu, pins);
    list.views.save("Open", list.query);
    await wrapper.get("[data-save-open]").trigger("click");
    await wrapper.get("form input").setValue("Next");
    await flushPromises();
    const button = wrapper.get("[data-view-pin] button");
    expect(button.attributes("aria-disabled")).toBe("true");
    expect(button.attributes("disabled")).toBeUndefined();
    expect(wrapper.text()).toContain("You can keep up to 1 pins");
    expect(wrapper.get("[data-save-pin]").attributes("disabled")).toBeDefined();
  });

  it("shows no pin controls without pins, and the toolbar passes pins to its menu", async () => {
    const plain = await setup(UiSavedViewsMenu);
    plain.list.views.save("Open", plain.list.query);
    await flushPromises();
    await plain.wrapper.get("[data-save-open]").trigger("click");
    expect(plain.wrapper.find("[data-view-pin]").exists()).toBe(false);
    expect(plain.wrapper.find("[data-save-pin]").exists()).toBe(false);
    cleanup();
    const toolbar = await setup(UiListToolbar, usePins(memoryStore()));
    toolbar.list.views.save("Open", toolbar.list.query);
    await flushPromises();
    expect(toolbar.wrapper.find("[data-view-pin]").exists()).toBe(true);
  });
});
