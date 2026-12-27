// The list toolbar's keyboard (B-261126-list-ui-toolbar-keyboard): one roving tab stop per group, Left/Right and
// Home/End within a group, arrows left alone in the search box, which is a stop of its own. Synthetic data only.
import { flushPromises, type VueWrapper } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiListToolbar, UiSortChips, useList, type SortLevel } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
}

const definition = defineList<Row>({
  id: "test.roving",
  rowId: (row) => row.id,
  boardBy: "status",
  columns: [
    { key: "name", label: "Name", pinned: true, sortable: true },
    { key: "kind", label: "Kind" },
  ],
  filters: [{ key: "status", label: "Status", kind: "multi", options: [{ value: "draft", label: "Draft" }] }],
});

const Toolbar: Component = UiListToolbar;
const Sort: Component = UiSortChips;
const FOCUSABLE = "button, input, select, textarea, summary, a[href]";

async function setup(): Promise<VueWrapper> {
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }));
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  localStorage.clear();
  const Host = defineComponent({
    setup() {
      const list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) });
      const levels = ref<SortLevel[]>([{ field: "name", desc: false }]);
      return () => h(Toolbar, { list }, { order: () => h(Sort, { modelValue: levels.value, fields: ["name", "kind"], label: (f: string) => f }) });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return wrapper;
}

function group(wrapper: VueWrapper, name: string): HTMLElement {
  return wrapper.get<HTMLElement>(`[data-group="${name}"]`).element;
}

/** The group's own controls, without those inside a disclosure's panel (they keep their natural order). */
function controls(of: HTMLElement): HTMLElement[] {
  return [...of.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((element) => {
    const details = element.closest("details");
    return details === null || !of.contains(details) || element.tagName === "SUMMARY";
  });
}

function press(target: Element, key: string): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

describe("list toolbar roving focus", () => {
  it("tab_order_has_one_stop_per_group", async () => {
    const wrapper = await setup();
    for (const name of ["order", "layout", "options"]) {
      const items = controls(group(wrapper, name));
      expect(items.length, name).toBeGreaterThan(0);
      // A select keeps its arrows, so it is a stop of its own (the next test).
      expect(items.filter((item) => item.tabIndex === 0 && !(item instanceof HTMLSelectElement)), name).toEqual([items[0]]);
      expect(items.filter((item) => item instanceof HTMLSelectElement && item.tabIndex !== 0), name).toEqual([]);
    }
  });

  // The search box keeps its arrows, so no key could leave it for the rest of the group (WCAG 2.1.1): the other
  // controls have a tab stop of their own.
  it("a_text_field_does_not_take_the_groups_tab_stop_from_the_other_controls", async () => {
    const wrapper = await setup();
    const items = controls(group(wrapper, "find"));
    const search = items[0] as HTMLElement;
    const stops = (): HTMLElement[] => items.filter((item) => item.tabIndex === 0);
    const filters = wrapper.get<HTMLElement>("[data-testid=filters-button]").element;
    expect(stops()).toEqual([search, items[1]]);
    filters.focus();
    expect(stops()).toEqual([search, filters]);
    search.focus();
    expect(stops()).toEqual([search, filters]);
  });

  it("arrows_move_within_a_group_and_wrap", async () => {
    const wrapper = await setup();
    const layout = controls(group(wrapper, "layout"));
    expect(layout.length).toBeGreaterThanOrEqual(3);
    layout[0]?.focus();
    expect(press(layout[0] as HTMLElement, "ArrowRight").defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(layout[1]);
    press(layout[1] as HTMLElement, "End");
    expect(document.activeElement).toBe(layout.at(-1));
    press(layout.at(-1) as HTMLElement, "ArrowRight");
    expect(document.activeElement).toBe(layout[0]);
    press(layout[0] as HTMLElement, "ArrowLeft");
    expect(document.activeElement).toBe(layout.at(-1));
    press(layout.at(-1) as HTMLElement, "Home");
    expect(document.activeElement).toBe(layout[0]);
  });

  it("the_last_focused_control_is_the_group_tab_stop", async () => {
    const wrapper = await setup();
    const layout = controls(group(wrapper, "layout"));
    layout[0]?.focus();
    press(layout[0] as HTMLElement, "ArrowRight");
    expect(layout.map((item) => item.tabIndex)).toEqual(layout.map((_, at) => (at === 1 ? 0 : -1)));
    // Other groups keep their own stop.
    const options = controls(group(wrapper, "options"));
    expect(options.filter((item) => item.tabIndex === 0)).toEqual([options[0]]);
  });

  it("arrows_in_the_search_box_do_not_move_focus", async () => {
    const wrapper = await setup();
    const search = wrapper.get<HTMLInputElement>("input[type=search]").element;
    search.focus();
    for (const key of ["ArrowRight", "ArrowLeft", "Home", "End"]) {
      expect(press(search, key).defaultPrevented, key).toBe(false);
      expect(document.activeElement).toBe(search);
    }
  });

  it("arrows_stay_with_an_open_filters_panel", async () => {
    const wrapper = await setup();
    const details = wrapper.get<HTMLDetailsElement>("[data-testid=filters-pop]").element;
    details.open = true;
    await flushPromises();
    const summary = details.querySelector("summary") as HTMLElement;
    summary.focus();
    expect(press(summary, "ArrowRight").defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(summary);
    // The panel's own controls stay in the natural Tab order.
    const panelInput = details.querySelector<HTMLInputElement>(".ui-filters__panel input");
    expect(panelInput?.tabIndex).toBe(0);
  });

  it("controls_added_later_join_their_group", async () => {
    const wrapper = await setup();
    const find = group(wrapper, "find");
    const before = controls(find).length;
    const extra = document.createElement("button");
    extra.type = "button";
    extra.textContent = "Extra";
    find.append(extra);
    await flushPromises();
    expect(controls(find)).toHaveLength(before + 1);
    expect(extra.tabIndex).toBe(-1);
    const last = controls(find).at(-2) as HTMLElement;
    last.focus();
    press(last, "ArrowRight");
    expect(document.activeElement).toBe(extra);
  });

  it("toolbar_with_roving_has_no_axe_violations", async () => {
    const wrapper = await setup();
    const layout = controls(group(wrapper, "layout"));
    layout[0]?.focus();
    press(layout[0] as HTMLElement, "ArrowRight");
    expect((await axe.run(wrapper.get(".ui-toolbar").element, axeOptions)).violations).toEqual([]);
  });
});
