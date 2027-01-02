// A compact list toolbar (B-261213-lists-compact-toolbar): the saved views and layout groups can be hidden or folded
// into one menu, and a list with a single layout has no layout group. Synthetic data only.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defaultListLayouts, defineList, tableLayout, UiListToolbar, useList, type ListDefinition } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
}

const definition = defineList<Row>({
  id: "test.compact",
  rowId: (row) => row.id,
  columns: [
    { key: "name", label: "Name", pinned: true, sortable: true },
    { key: "kind", label: "Kind" },
  ],
  filters: [{ key: "kind", label: "Kind", kind: "text" }],
  layouts: defaultListLayouts,
});

const Toolbar: Component = UiListToolbar;

async function setup(props: Record<string, unknown> = {}, listDefinition: ListDefinition<Row> = definition) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  const Host = defineComponent({
    setup() {
      const list = useList(listDefinition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) });
      return () => h(Toolbar, { list, ...props });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return wrapper;
}

const groupsOf = (wrapper: Awaited<ReturnType<typeof setup>>): (string | undefined)[] => wrapper.findAll("[data-group]").map((group) => group.attributes("data-group"));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("compact list toolbar", () => {
  it("saved_views_and_layout_groups_can_be_hidden", async () => {
    const wrapper = await setup({ savedViews: false, layout: false });
    expect(groupsOf(wrapper)).toEqual(["find"]);
    expect(wrapper.find(".ui-views, [data-copy-link], [data-testid='view-menu']").exists()).toBe(false);
  });

  it("one_layout_has_no_layout_group_but_keeps_its_options", async () => {
    const wrapper = await setup({}, { ...definition, layouts: [tableLayout] });
    expect(groupsOf(wrapper)).toEqual(["find", "views", "options"]);
  });

  it("compact_folds_views_and_layout_into_one_menu", async () => {
    const wrapper = await setup({ compact: true });
    const menu = wrapper.get("details.ui-toolbar__menu");
    expect(menu.attributes("open")).toBeUndefined();
    expect(menu.get(":scope > summary").text()).toBe("View");
    expect(menu.find(".ui-views").exists()).toBe(true);
    expect(menu.find("[data-copy-link]").exists()).toBe(true);
    expect(menu.find('[data-group="layout"] [data-layout="cards"]').exists()).toBe(true);
    expect(menu.find('[data-group="options"]').exists()).toBe(true);
    // The layout groups are not folded a second time into a menu of their own.
    expect(menu.find("details.ui-viewmenu").exists()).toBe(false);
  });

  it("compact_menu_is_one_tab_stop_and_escape_closes_the_innermost_menu_first", async () => {
    const wrapper = await setup({ compact: true });
    const menu = wrapper.get("details.ui-toolbar__menu");
    const summary = menu.get<HTMLElement>(":scope > summary");
    expect(summary.element.tabIndex).toBe(0);
    const views = menu.get<HTMLDetailsElement>("details.ui-views");
    menu.element.setAttribute("open", "");
    views.element.open = true;
    await views.get("[data-save-open]").trigger("click");
    await views.get("[data-view-name]").trigger("keydown", { key: "Escape" });
    expect(views.find("[data-view-name]").exists()).toBe(false);
    expect(views.element.open).toBe(true);
    await views.get("[data-save-open]").trigger("keydown", { key: "Escape" });
    expect(views.element.open).toBe(false);
    expect(menu.attributes("open")).toBeDefined();
    expect(document.activeElement).toBe(views.get("summary").element);
    await views.get("summary").trigger("keydown", { key: "Escape" });
    expect(menu.attributes("open")).toBeUndefined();
    expect(document.activeElement).toBe(summary.element);
  });

  it("compact_menu_has_no_axe_violations", async () => {
    const wrapper = await setup({ compact: true });
    wrapper.get("details.ui-toolbar__menu").element.setAttribute("open", "");
    const result = await axe.run(wrapper.element as Element, axeOptions);
    expect(result.violations).toEqual([]);
  });
});
