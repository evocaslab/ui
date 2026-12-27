// UiTabs: ARIA wiring, click, keyboard (arrows with wrap, Home, End), panels, badge, axe; useTabQuery address contract.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";
import type { PropType } from "vue";
import { routeLocationKey, routerKey } from "vue-router";

import { UiTabs, useTabQuery } from "../src";
import type { UiTabItem } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const TABS: UiTabItem[] = [
  { id: "one", label: "One", icon: "M0 0h1v1z" },
  { id: "two", label: "Two", badge: "new" },
  { id: "three", label: "Three" },
];

describe("UiTabs with a selected id that no tab has", () => {
  it("keeps the first tab in the Tab order, with none selected", () => {
    const w = mountAttached(UiTabs, { props: { tabs: TABS, modelValue: "gone", label: "Sections" } });
    const tabs = w.findAll('[role="tab"]');
    expect(tabs.map((tab) => tab.attributes("tabindex"))).toEqual(["0", "-1", "-1"]);
    expect(tabs.map((tab) => tab.attributes("aria-selected"))).toEqual(["false", "false", "false"]);
  });
});

/** A host that owns the v-model, like a page does. */
function make(props: { keep?: boolean } = {}) {
  const Host = defineComponent({
    setup() {
      const tab = ref("one");
      return () =>
        h(
          UiTabs,
          { tabs: TABS, modelValue: tab.value, label: "Sections", prefix: "t", keep: props.keep ?? false, "onUpdate:modelValue": (v: string) => (tab.value = v) },
          { default: ({ id }: { id: string }) => h("p", { class: "body" }, `body ${id}`) },
        );
    },
  });
  return mountAttached(Host);
}

const Probe = defineComponent({
  props: { run: { type: Function as PropType<() => void>, required: true } },
  setup(props) {
    props.run();
    return () => h("i");
  },
});

afterEach(cleanup);

describe("UiTabs", () => {
  it("wires tablist, tabs and panels with ARIA and a roving tabindex", () => {
    const w = make();
    const list = w.get('[role="tablist"]');
    expect(list.attributes("aria-label")).toBe("Sections");
    const tabs = list.findAll('[role="tab"]');
    expect(tabs.map((t) => t.attributes("aria-selected"))).toEqual(["true", "false", "false"]);
    expect(tabs.map((t) => t.attributes("tabindex"))).toEqual(["0", "-1", "-1"]);
    for (const tab of tabs) {
      const panel = w.get(`#${tab.attributes("aria-controls")}`);
      expect(panel.attributes("role")).toBe("tabpanel");
      expect(panel.attributes("aria-labelledby")).toBe(tab.attributes("id"));
    }
  });

  it("passes axe", async () => {
    const w = make();
    const result = await axe.run(w.element as HTMLElement, axeOptions);
    expect(result.violations).toEqual([]);
  });

  it("shows the badge and the icon beside the label", () => {
    const w = make();
    expect(w.get('[data-tab-id="two"] .ui-tabs__badge').text()).toBe("new");
    expect(w.find('[data-tab-id="one"] svg').exists()).toBe(true);
  });

  it("selects on click and shows only that panel's content", async () => {
    const w = make();
    expect(w.findAll(".body").map((b) => b.text())).toEqual(["body one"]);
    await w.get('[data-tab-id="three"]').trigger("click");
    expect(w.get('[data-tab-id="three"]').attributes("aria-selected")).toBe("true");
    expect(w.findAll(".body").map((b) => b.text())).toEqual(["body three"]);
    expect(w.get("#t-panel-three").attributes("hidden")).toBeUndefined();
    expect(w.get("#t-panel-one").attributes("hidden")).toBeDefined();
  });

  it("keeps every panel's content and hides the others with `keep`", async () => {
    const w = make({ keep: true });
    expect(w.findAll(".body")).toHaveLength(3);
    expect(w.get("#t-panel-two").attributes("hidden")).toBeDefined();
    await w.get('[data-tab-id="two"]').trigger("click");
    expect(w.get("#t-panel-two").attributes("hidden")).toBeUndefined();
  });

  it("renders a named slot for one tab id", () => {
    const w = mountAttached(UiTabs, {
      props: { tabs: TABS, modelValue: "two", label: "Sections", prefix: "t" },
      slots: { two: () => h("p", { class: "named" }, "named two") },
    });
    expect(w.get(".named").text()).toBe("named two");
  });

  it("moves and selects with the arrow keys (wrapping), Home and End, and focuses the new tab", async () => {
    const w = make();
    const press = async (id: string, key: string) => {
      await w.get(`[data-tab-id="${id}"]`).trigger("keydown", { key });
      await nextTick();
    };
    await press("one", "ArrowRight");
    expect(w.get('[data-tab-id="two"]').attributes("aria-selected")).toBe("true");
    expect(document.activeElement?.id).toBe("t-tab-two");
    await press("two", "End");
    expect(w.get('[data-tab-id="three"]').attributes("aria-selected")).toBe("true");
    await press("three", "ArrowRight");
    expect(w.get('[data-tab-id="one"]').attributes("aria-selected")).toBe("true");
    await press("one", "ArrowLeft");
    expect(w.get('[data-tab-id="three"]').attributes("aria-selected")).toBe("true");
    await press("three", "Home");
    expect(w.get('[data-tab-id="one"]').attributes("aria-selected")).toBe("true");
    expect(document.activeElement?.id).toBe("t-tab-one");
    await press("one", "ArrowDown");
    expect(w.get('[data-tab-id="two"]').attributes("aria-selected")).toBe("true");
  });

  it("ignores other keys and modified arrows", async () => {
    const w = make();
    await w.get('[data-tab-id="one"]').trigger("keydown", { key: "ArrowRight", ctrlKey: true });
    await w.get('[data-tab-id="one"]').trigger("keydown", { key: "a" });
    expect(w.get('[data-tab-id="one"]').attributes("aria-selected")).toBe("true");
  });

  it("gives unique ids to two lists without a prefix", () => {
    const Two = defineComponent({
      render: () => h("div", [h(UiTabs, { tabs: TABS, modelValue: "one", label: "A" }), h(UiTabs, { tabs: TABS, modelValue: "one", label: "B" })]),
    });
    const w = mountAttached(Two);
    const ids = w.findAll('[role="tab"]').map((t) => t.attributes("id"));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps the tab list on one scrollable row below 560 px", () => {
    const css = readFileSync(resolve(process.cwd(), "src/tabs.css"), "utf8");
    const phone = css.match(/@media\s*\(max-width:\s*559\.98px\)\s*\{([\s\S]*?\n)\}/u)?.[1] ?? "";
    expect(phone).not.toBe("");
    expect(phone).not.toContain("flex-direction: column");
    expect(phone).toContain("flex-wrap: nowrap");
    expect(phone).toContain("overflow-x: auto");
    expect(phone).toContain("flex: 0 0 auto");
    expect(phone).toContain("white-space: nowrap");
  });

  it("scrolls the tab list horizontally to keep the active tab visible", async () => {
    const fiveTabs: UiTabItem[] = [
      { id: "a", label: "General" },
      { id: "b", label: "Account" },
      { id: "c", label: "Notifications" },
      { id: "d", label: "Appearance" },
      { id: "e", label: "Advanced" },
    ];
    const tab = ref("e");
    const Host = defineComponent({
      setup: () => () =>
        h(UiTabs, {
          tabs: fiveTabs,
          modelValue: tab.value,
          label: "Settings",
          prefix: "s",
          "onUpdate:modelValue": (v: string) => (tab.value = v),
        }),
    });
    const w = mountAttached(Host);
    const list = w.get('[role="tablist"]').element as HTMLElement;
    Object.defineProperty(list, "scrollWidth", { value: 600, configurable: true });
    Object.defineProperty(list, "clientWidth", { value: 390, configurable: true });
    list.scrollLeft = 0;
    const rect = (left: number, width: number): DOMRect => ({
      x: left,
      y: 0,
      left,
      right: left + width,
      top: 0,
      bottom: 44,
      width,
      height: 44,
      toJSON: () => ({}),
    });
    list.getBoundingClientRect = () => rect(0, 390);
    const tabA = w.get('[data-tab-id="a"]').element as HTMLElement;
    const tabE = w.get('[data-tab-id="e"]').element as HTMLElement;
    tabA.getBoundingClientRect = () => rect(-120, 100);
    tabE.getBoundingClientRect = () => rect(480, 120);

    // Selecting tab "a" (clipped on the left) scrolls left by 120 px.
    tab.value = "a";
    await nextTick();
    await nextTick();
    expect(list.scrollLeft).toBe(-120);

    // Selecting tab "e" (right edge at 600) scrolls right so it fits inside the 390 px container.
    list.scrollLeft = 0;
    tab.value = "e";
    await nextTick();
    await nextTick();
    expect(list.scrollLeft).toBe(210);
  });

  it("renders no panels and omits aria-controls when `panels` is false", async () => {
    const w = mountAttached(UiTabs, {
      props: { tabs: TABS, modelValue: "one", label: "Views", prefix: "v", panels: false },
    });
    expect(w.findAll('[role="tabpanel"]')).toHaveLength(0);
    for (const tab of w.findAll('[role="tab"]')) {
      expect(tab.attributes("aria-controls")).toBeUndefined();
    }
    const result = await axe.run(w.element as HTMLElement, axeOptions);
    expect(result.violations).toEqual([]);
  });

  it("renders the `#end` slot beside the tablist outside role=tablist", async () => {
    const w = mountAttached(UiTabs, {
      props: { tabs: TABS, modelValue: "one", label: "Views", prefix: "v", panels: false },
      slots: { end: () => h("button", { type: "button", class: "trailing-btn" }, "Cards") },
    });
    const list = w.get('[role="tablist"]');
    expect(list.find(".trailing-btn").exists()).toBe(false);
    expect(w.get(".ui-tabs__end .trailing-btn").text()).toBe("Cards");
    const result = await axe.run(w.element as HTMLElement, axeOptions);
    expect(result.violations).toEqual([]);
  });

  it("sets a per-tab `title` tooltip when provided", () => {
    const withTitle: UiTabItem[] = [
      { id: "list", label: "List" },
      { id: "split", label: "Split", title: "Show list and detail side by side" },
    ];
    const w = mountAttached(UiTabs, {
      props: { tabs: withTitle, modelValue: "list", label: "Views", prefix: "v" },
    });
    expect(w.get('[data-tab-id="list"]').attributes("title")).toBeUndefined();
    expect(w.get('[data-tab-id="split"]').attributes("title")).toBe("Show list and detail side by side");
  });

  it("exposes `badgeLabel` to screen readers while hiding the visual badge text", async () => {
    const withBadgeLabel: UiTabItem[] = [
      { id: "list", label: "List", badge: "3", badgeLabel: "3 things need a look" },
      { id: "all", label: "All", badge: "new" },
    ];
    const w = mountAttached(UiTabs, {
      props: { tabs: withBadgeLabel, modelValue: "list", label: "Views", prefix: "v" },
    });
    const labeled = w.get('[data-tab-id="list"] .ui-tabs__badge');
    expect(labeled.get('[aria-hidden="true"]').text()).toBe("3");
    expect(labeled.get(".ui-tabs__sr").text()).toBe("3 things need a look");

    const plain = w.get('[data-tab-id="all"] .ui-tabs__badge');
    expect(plain.find(".ui-tabs__sr").exists()).toBe(false);
    expect(plain.text()).toBe("new");

    const result = await axe.run(w.element as HTMLElement, axeOptions);
    expect(result.violations).toEqual([]);
  });
});

describe("useTabQuery", () => {
  const IDS = ["data", "files", "history"] as const;
  function mountWith(query: Record<string, unknown>) {
    const route = { name: "x", path: "/x", query };
    const replace = vi.fn((to: { query: Record<string, unknown> }) => {
      route.query = to.query;
      return Promise.resolve();
    });
    let tab!: ReturnType<typeof useTabQuery<(typeof IDS)[number]>>;
    mountAttached(Probe, {
      props: { run: () => (tab = useTabQuery(IDS)) },
      global: { provide: { [routeLocationKey as symbol]: route, [routerKey as symbol]: { replace } } },
    });
    return { tab, replace };
  }

  it("reads the tab from ?tab= and falls back to the first on an unknown value", () => {
    expect(mountWith({ tab: "history" }).tab.value).toBe("history");
    expect(mountWith({ tab: "nope" }).tab.value).toBe("data");
    expect(mountWith({}).tab.value).toBe("data");
  });

  it("writes the tab into the address, keeps other keys, drops the key for the first tab", async () => {
    const { tab, replace } = mountWith({ q: "x" });
    tab.value = "files";
    await nextTick();
    expect(replace).toHaveBeenLastCalledWith({ path: "/x", query: { q: "x", tab: "files" } });
    tab.value = "data";
    await nextTick();
    expect(replace).toHaveBeenLastCalledWith({ path: "/x", query: { q: "x" } });
  });

  it("works without a router as plain state", async () => {
    let tab!: ReturnType<typeof useTabQuery<(typeof IDS)[number]>>;
    mountAttached(Probe, { props: { run: () => (tab = useTabQuery(IDS)) } });
    tab.value = "files";
    await nextTick();
    expect(tab.value).toBe("files");
  });
});
