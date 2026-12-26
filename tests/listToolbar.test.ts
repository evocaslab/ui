// The list toolbar in four labelled groups: find (search, filters panel, saved views, chips and clear all), order,
// layout and layout options; the layout groups fold into one View menu below 820 px. Synthetic data only.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiFiltersPanel, UiListToolbar, UiSortChips, UiViewMenu, useList, type List, type SortLevel } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
}

const definition = defineList<Row>({
  id: "test.toolbar",
  rowId: (row) => row.id,
  boardBy: "status",
  columns: [
    { key: "name", label: "Name", pinned: true, sortable: true },
    { key: "kind", label: "Kind" },
  ],
  filters: [
    { key: "status", label: "Status", kind: "multi", options: [{ value: "draft", label: "Draft" }, { value: "approved", label: "Approved" }] },
    { key: "unit", label: "Unit", kind: "select", options: [{ value: "u1", label: "Unit A" }] },
    { key: "title", label: "Title", kind: "text" },
    { key: "created", label: "Created", kind: "date-range" },
  ],
});

const Toolbar: Component = UiListToolbar;
const Filters: Component = UiFiltersPanel;
const ViewMenu: Component = UiViewMenu;
const Sort: Component = UiSortChips;

type Slots = Record<string, (scope: Record<string, unknown>) => unknown>;

async function setup(component: Component, withOrder = true, wide = true, slots: Slots = {}) {
  vi.stubGlobal("matchMedia", () => ({ matches: wide, addEventListener: () => undefined, removeEventListener: () => undefined }));
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  localStorage.clear();
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) });
      const levels = ref<SortLevel[]>([{ field: "name", desc: false }]);
      return () =>
        h(component, { list }, {
          ...(withOrder ? { order: () => h(Sort, { modelValue: levels.value, fields: ["name", "kind"], label: (f: string) => f }) } : {}),
          ...slots,
        });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  return { wrapper, list };
}

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

describe("list toolbar groups", () => {
  it("toolbar_has_five_named_groups", async () => {
    const { wrapper } = await setup(Toolbar);
    const groups = wrapper.findAll("[data-group]");
    expect(groups.map((group) => group.attributes("data-group"))).toEqual(["find", "views", "order", "layout", "options"]);
    expect(groups.map((group) => group.attributes("aria-label"))).toEqual(["Find", "Views", "Order", "Layout", "Layout options"]);
    expect(wrapper.get('[data-group="find"]').attributes("role")).toBe("search");
  });

  it("saved_views_live_in_their_own_views_group_not_in_find", async () => {
    const { wrapper } = await setup(Toolbar);
    expect(wrapper.find('[data-group="views"] [data-copy-link]').exists()).toBe(true);
    expect(wrapper.find('[data-group="find"] [data-copy-link]').exists()).toBe(false);
    expect(wrapper.find('[data-group="views"] .ui-viewmenu, [data-group="views"] details').exists()).toBe(true);
  });

  it("active_chips_live_in_find_group", async () => {
    const { wrapper, list } = await setup(Toolbar);
    await wrapper.get(".ui-filters input[type=checkbox]").setValue(true);
    list.query.q = "alpha";
    await flushPromises();
    const find = wrapper.get('[data-group="find"]');
    expect(find.findAll(".ui-list__chip")).toHaveLength(2);
    expect(find.get('[data-testid="filters-badge"]').text()).toBe("1");
    expect(find.find('[data-testid="filters-clear"]').exists()).toBe(true);
    expect(wrapper.findAll(".ui-list__chips")).toHaveLength(1);
    await find.get('[data-testid="filters-clear"]').trigger("click");
    expect(list.query.q).toBe("");
    expect(list.query.filters).toEqual({});
  });

  it("keeps the shown-filters chooser beside Filters, before the chips of what is filtered", async () => {
    const { wrapper } = await setup(Toolbar);
    await wrapper.get(".ui-filters input[type=checkbox]").setValue(true);
    const find = wrapper.get('[data-group="find"]').element;
    const follows = (first: string, second: string): boolean =>
      ((find.querySelector(first)?.compareDocumentPosition(find.querySelector(second) as Node) ?? 0) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0; // reason: both selectors match, or the expect fails
    expect(find.querySelector("[data-shown-filters]")).not.toBeNull();
    expect(find.querySelector(".ui-list__chips")).not.toBeNull();
    expect(follows('[data-testid="filters-pop"]', "[data-shown-filters]")).toBe(true);
    expect(follows("[data-shown-filters]", ".ui-list__chips")).toBe(true);
  });

  it("puts order, layout and layout options in one card", async () => {
    const { wrapper } = await setup(Toolbar);
    const display = wrapper.findAll(".ui-toolbar__display");
    expect(display).toHaveLength(1);
    expect(display[0]?.findAll("[data-group]").map((group) => group.attributes("data-group"))).toEqual(["order", "layout", "options"]);
  });

  it("names the search input: <list id>-q by default", async () => {
    const { wrapper } = await setup(Toolbar);
    expect(wrapper.get("input[type=search]").attributes("name")).toBe("test.toolbar-q");
  });

  it("names the search input from definition.searchName", async () => {
    const named = defineList<Row>({ ...definition, searchName: "q" });
    const Host = defineComponent({
      setup() {
        const list = useList(named, { rows: ref([]), total: ref(0), error: ref<unknown>(null) });
        return () => h(Toolbar, { list });
      },
    });
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
    await router.push("/");
    const wrapper = mountAttached(Host, { global: { plugins: [router] } });
    expect(wrapper.get("input[type=search]").attributes("name")).toBe("q");
  });

  it("omits the order group without the slot and names the add-sort control", async () => {
    const { wrapper } = await setup(Toolbar, false);
    expect(wrapper.findAll("[data-group]").map((group) => group.attributes("data-group"))).toEqual(["find", "views", "layout", "options"]);
    const ordered = await setup(Toolbar);
    const add = ordered.wrapper.get('[data-group="order"] select');
    expect(add.attributes("aria-label")).toBe("Add sort level");
    expect(add.get("option").text()).toBe("Add sort level");
  });
});

describe("UiFiltersPanel", () => {
  it("holds every filter in one disclosure with fields by kind", async () => {
    const { wrapper } = await setup(Filters);
    expect(wrapper.findAll("details")).toHaveLength(1);
    expect(wrapper.findAll("legend").map((legend) => legend.text())).toEqual(["Status", "Unit", "Title", "Created"]);
    expect(wrapper.findAll("input[type=checkbox]")).toHaveLength(2);
    expect(wrapper.findAll("input[type=radio]")).toHaveLength(1);
    expect(wrapper.findAll("input[type=text]")).toHaveLength(1);
    expect(wrapper.find('[data-testid="filters-badge"]').exists()).toBe(false);
  });

  it("counts, shows removable chips and clears all", async () => {
    const { wrapper, list } = await setup(Filters);
    await wrapper.get("input[type=checkbox]").setValue(true);
    await wrapper.get("input[type=radio]").setValue(true);
    expect(wrapper.get('[data-testid="filters-badge"]').text()).toBe("2");
    await wrapper.get(".ui-list__chip button").trigger("click");
    expect(wrapper.get('[data-testid="filters-badge"]').text()).toBe("1");
    await wrapper.get('[data-testid="filters-clear"]').trigger("click");
    expect(wrapper.find('[data-testid="filters-badge"]').exists()).toBe(false);
    expect(list.query.filters).toEqual({});
  });

  it("closes on Escape and returns focus to the Filters button", async () => {
    const { wrapper } = await setup(Filters);
    const details = wrapper.get<HTMLDetailsElement>('[data-testid="filters-pop"]');
    details.element.open = true;
    const field = wrapper.get<HTMLInputElement>("input[type=text]").element;
    field.focus();
    await wrapper.get("input[type=text]").trigger("keydown", { key: "Escape" });
    expect(details.element.open).toBe(false);
    expect(document.activeElement).toBe(wrapper.get('[data-testid="filters-button"]').element);
  });

  it("leaves the chips to the caller with chips=false", async () => {
    const { wrapper } = await setup(
      defineComponent({ props: { list: { type: Object, required: true } }, render() { return h(Filters, { list: this.list, chips: false }); } }),
    );
    await wrapper.get("input[type=checkbox]").setValue(true);
    expect(wrapper.find(".ui-list__chips").exists()).toBe(false);
  });

  it("filters_button_icon_slot_renders_before_the_label", async () => {
    const { wrapper } = await setup(Filters, false, true, { "button-icon": () => h("span", { "data-icon": "filters", "aria-hidden": "true" }, "*") });
    const button = wrapper.get('[data-testid="filters-button"]');
    expect(button.element.firstElementChild?.getAttribute("data-icon")).toBe("filters");
    expect(button.text()).toBe("*Filters");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });

  it("filters_clear_icon_slot_renders_before_clear_all", async () => {
    const { wrapper } = await setup(Filters, false, true, { "clear-icon": () => h("span", { "data-icon": "clear", "aria-hidden": "true" }, "x") });
    await wrapper.get("input[type=checkbox]").setValue(true);
    const clear = wrapper.get('[data-testid="filters-clear"]');
    expect(clear.element.firstElementChild?.getAttribute("data-icon")).toBe("clear");
    expect(clear.text()).toBe("xClear all filters");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });

  it("filters_date_field_slot_replaces_native_inputs_and_sets_the_range", async () => {
    const scopes: { label: string; value: string; set: (value: string) => void }[] = [];
    const dateField = (scope: Record<string, unknown>) => {
      const typed = scope as { label: string; value: string; set: (value: string) => void }; // reason: the slot's declared scope
      scopes.push(typed);
      return h("span", { "data-date-field": typed.label }, `${typed.label}: ${typed.value}`);
    };
    const { wrapper, list } = await setup(Filters, false, true, { "date-field": dateField });
    const select = wrapper.findAll("select").find((candidate) => candidate.attributes("aria-label") === "Created");
    await select?.setValue("custom");
    expect(wrapper.findAll("input[type=date]")).toHaveLength(0);
    expect(wrapper.findAll("[data-date-field]").map((field) => field.attributes("data-date-field"))).toEqual(["From", "To"]);
    const latest = (label: string) => [...scopes].reverse().find((scope) => scope.label === label);
    latest("From")?.set("2024-03-01");
    await flushPromises();
    const before = list.query.filters.created;
    expect(before?.[0]?.startsWith("2024-03-01..")).toBe(true);
    latest("To")?.set("not a day");
    await flushPromises();
    expect(list.query.filters.created).toEqual(before);
    latest("To")?.set("2024-03-31");
    await flushPromises();
    expect(list.query.filters.created).toEqual(["2024-03-01..2024-03-31"]);
    expect(latest("To")?.value).toBe("2024-03-31");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });
});

describe("UiViewMenu", () => {
  it("keeps the groups open from 820 px and folds them into a closed View menu below", async () => {
    const wide = await setup(ViewMenu, false, true);
    expect(wide.wrapper.get('[data-testid="view-menu"]').attributes("open")).toBeDefined();
    cleanup();
    const narrow = await setup(ViewMenu, false, false);
    expect(narrow.wrapper.get('[data-testid="view-menu"]').attributes("open")).toBeUndefined();
    expect(narrow.wrapper.get("summary").text()).toBe("View");
  });

  it("shows only the options the layout supports", async () => {
    const { wrapper, list } = await setup(ViewMenu, false);
    expect(wrapper.text()).toContain("Columns");
    list.prefs.view = "cards";
    await flushPromises();
    expect(wrapper.text()).not.toContain("Columns");
    expect(wrapper.text()).toContain("Density");
    list.prefs.view = "board";
    await flushPromises();
    expect(wrapper.find('[data-group="options"]').exists()).toBe(false);
  });

  it("view_menu_summary_icon_slot_renders_before_view", async () => {
    const { wrapper } = await setup(ViewMenu, false, false, { "summary-icon": () => h("span", { "data-icon": "view", "aria-hidden": "true" }, "#") });
    const summary = wrapper.get("summary");
    expect(summary.element.firstElementChild?.getAttribute("data-icon")).toBe("view");
    expect(summary.text()).toBe("#View");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });

  it("view_menu_extra_slot_renders_at_the_end_of_the_body", async () => {
    const { wrapper } = await setup(ViewMenu, false, true, { extra: () => h("button", { type: "button", "data-extra": "" }, "Saved views") });
    const body = wrapper.get(".ui-viewmenu__body");
    expect(body.element.lastElementChild?.hasAttribute("data-extra")).toBe(true);
    expect(body.element.lastElementChild?.previousElementSibling?.getAttribute("data-group")).toBe("options");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });
});

describe("accessibility", () => {
  it("has no axe violations with filters set, open and closed", async () => {
    const { wrapper } = await setup(Toolbar);
    await wrapper.get(".ui-filters summary").trigger("click");
    await wrapper.get(".ui-filters input[type=checkbox]").setValue(true);
    const results = await axe.run(wrapper.element, axeOptions);
    expect(results.violations).toEqual([]);
  });
});
