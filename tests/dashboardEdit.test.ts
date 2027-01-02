// useDashboard and UiDashboard's edit mode: edit, save, reopen, reset; what is not known is kept.
import { flushPromises, type VueWrapper } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";

import { browserDashboardStore, UiDashboard, useDashboard, type DashboardDefinition, type SavedDashboard } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const definition: DashboardDefinition = {
  id: "shop",
  widgets: [
    { id: "orders", title: "Orders", kind: "figure", sizes: ["s", "m"], size: "s" },
    { id: "sales", title: "Sales", kind: "figure", sizes: ["s"], size: "s" },
    { id: "chart", title: "By day", kind: "block", sizes: ["l", "full"], size: "l" },
    { id: "ideas", title: "Ideas", kind: "block", sizes: ["m"], size: "m", hidden: true },
  ],
};
const KEY = "ui.dashboard.v1.shop";

beforeEach(() => localStorage.clear());
afterEach(() => cleanup());

const Host = defineComponent(() => {
  const dashboard = useDashboard(definition);
  return () => h(UiDashboard, { definition, dashboard, label: "Shop" }, Object.fromEntries(definition.widgets.map((w) => [w.id, () => h("p", w.title)])));
});

async function open() {
  const wrapper = mountAttached(Host);
  await flushPromises();
  return wrapper;
}

const shown = (wrapper: VueWrapper): string[] => wrapper.findAll("li").map((li) => li.attributes("data-widget") ?? "");

async function press(wrapper: VueWrapper, name: string): Promise<void> {
  const button = wrapper.findAll("button").find((b) => (b.attributes("aria-label") ?? b.text()) === name);
  expect(button, name).toBeDefined();
  await button?.trigger("click");
  await flushPromises();
}

const focused = (): string | null => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent.trim() ?? null;
const status = (wrapper: VueWrapper): string => wrapper.find(".ui-dashboard__said").text();
const stored = (): SavedDashboard[] => JSON.parse(localStorage.getItem(KEY) ?? "[]") as SavedDashboard[];

describe("UiDashboard edit mode", () => {
  it("moves, resizes, hides and adds, then saves and reopens", async () => {
    let wrapper = await open();
    expect(shown(wrapper)).toEqual(["orders", "sales", "chart"]);
    await press(wrapper, "Edit dashboard");
    expect(focused()).toBe("Save");
    expect(wrapper.find(".ui-dashboard__body").attributes("inert")).toBeDefined();
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);

    await press(wrapper, "Move Sales earlier");
    expect(shown(wrapper)).toEqual(["sales", "orders", "chart"]);
    expect(status(wrapper)).toBe("Sales, position 1 of 3");
    expect(focused()).toBe("Move Sales earlier");
    await press(wrapper, "Move Sales earlier");
    expect(shown(wrapper)).toEqual(["sales", "orders", "chart"]);

    await wrapper.find('input[value="full"]').setValue(true);
    expect(status(wrapper)).toBe("By day, Full width");

    await press(wrapper, "Hide Orders");
    expect(shown(wrapper)).toEqual(["sales", "chart"]);
    expect(focused()).toBe("Move By day earlier");
    await press(wrapper, "Add Ideas");
    expect(shown(wrapper)).toEqual(["sales", "chart", "ideas"]);
    expect(focused()).toBe("Move Ideas earlier");
    expect(stored()).toEqual([]);

    await press(wrapper, "Save");
    expect(focused()).toBe("Edit dashboard");
    expect(stored().map((d) => d.name)).toEqual(["My dashboard"]);

    cleanup();
    wrapper = await open();
    expect(shown(wrapper)).toEqual(["sales", "chart", "ideas"]);

    await press(wrapper, "Edit dashboard");
    await press(wrapper, "Reset to default");
    expect(shown(wrapper)).toEqual(["orders", "sales", "chart"]);
    await press(wrapper, "Cancel");
    expect(shown(wrapper)).toEqual(["sales", "chart", "ideas"]);
    await press(wrapper, "Edit dashboard");
    await press(wrapper, "Reset to default");
    await press(wrapper, "Save");
    expect(shown(wrapper)).toEqual(["orders", "sales", "chart"]);
    expect(stored()).toHaveLength(1);
  });

  it("keeps unknown widgets and unknown fields, and offers a new widget without inserting it", async () => {
    browserDashboardStore().write("shop", [
      { name: "Mine", note: "kept", layout: { v: 1, items: [{ id: "gone", size: "m" }, { id: "sales", size: "s" }] } } as SavedDashboard,
    ]);
    const wrapper = await open();
    expect(shown(wrapper)).toEqual(["sales"]);
    await press(wrapper, "Edit dashboard");
    expect(wrapper.find('[role="group"]').text()).toContain("Add Orders (new)");
    await press(wrapper, "Reset to default");
    await press(wrapper, "Save");
    const [saved] = stored();
    expect(saved).toMatchObject({ name: "Mine", note: "kept" });
    expect(saved?.layout.items.map((i) => i.id)).toEqual(["orders", "sales", "chart", "ideas", "gone"]);
  });

  it("does not change a dashboard saved by a newer version", async () => {
    localStorage.setItem(KEY, JSON.stringify([{ name: "Later", layout: { v: 2, rows: [] } }]));
    const wrapper = await open();
    expect(shown(wrapper)).toEqual(["orders", "sales", "chart"]);
    expect(wrapper.text()).toContain("saved by a newer version");
    expect(wrapper.find('[data-act="edit"]').attributes("disabled")).toBeDefined();
    expect(stored()).toEqual([{ name: "Later", layout: { v: 2, rows: [] } }]);
  });
});
