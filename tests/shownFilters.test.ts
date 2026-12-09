import { flushPromises, type VueWrapper } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiListToolbar, useList, type List } from "../src";
import { shownFilterKeys } from "../src/lists/listPrefs";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

interface Row {
  id: string;
}

const definition = defineList<Row>({
  id: "test.shown-filters",
  rowId: (row) => row.id,
  columns: [{ key: "id", label: "Id", pinned: true }],
  filters: [
    { key: "status", label: "Status", kind: "select", options: [{ value: "open", label: "Open" }] },
    { key: "owner", label: "Owner", kind: "text" },
    { key: "team", label: "Team", kind: "select", options: [{ value: "a", label: "A" }] },
  ],
});

// A generic SFC through h() infers R = unknown; the plain Component type takes any list (as in listToolbar.test.ts).
const Toolbar: Component = UiListToolbar;

async function setup(): Promise<{ wrapper: VueWrapper; list: List<Row> }> {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  localStorage.clear();
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) });
      return () => h(Toolbar, { list });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list };
}

const panelLabels = (wrapper: VueWrapper): string[] => wrapper.findAll(".ui-filters__field").map((field) => field.text().split("\n")[0]?.trim().split(/\s{2,}/u)[0] ?? "");
const shownKeys = (list: List<Row>): string[] => list.shownFilters.value.map((filter) => filter.key);
const row = (wrapper: VueWrapper, key: string) => wrapper.get(`[data-shown-filters] [data-column="${key}"]`);

describe("shown filters", () => {
  it("hides and reorders filters from the toolbar's chooser; the panel follows", async () => {
    const { wrapper, list } = await setup();
    expect(shownKeys(list)).toEqual(["status", "owner", "team"]);
    expect(panelLabels(wrapper)).toHaveLength(3);
    await row(wrapper, "owner").get("input").setValue(false);
    expect(list.prefs.filters).toEqual(["status", "team"]);
    await row(wrapper, "team").get('[data-move="up"]').trigger("click");
    await flushPromises();
    expect(shownKeys(list)).toEqual(["team", "status"]);
    expect(wrapper.findAll(".ui-filters__field")).toHaveLength(2);
    expect(document.activeElement).toBe(row(wrapper, "team").find("[data-move]").element);
    await wrapper.get("[data-shown-filters] > div > button:last-child").trigger("click");
    expect(list.prefs.filters).toBeNull();
    expect(shownKeys(list)).toEqual(["status", "owner", "team"]);
  });

  it("a filter that holds a value is always shown and cannot be unchecked", async () => {
    const { wrapper, list } = await setup();
    list.prefs.filters = ["status"];
    list.setFilter("team", ["a"]);
    await flushPromises();
    expect(shownKeys(list)).toEqual(["status", "team"]);
    const team = row(wrapper, "team").get("input");
    expect((team.element as HTMLInputElement).checked).toBe(true);
    expect(team.attributes("disabled")).toBeDefined();
    expect(shownFilterKeys(definition, ["owner"], { filters: {}, exclude: { status: ["open"] } })).toEqual(["owner", "status"]);
  });

  it("a saved view keeps the shown filters and applying it restores them", async () => {
    const { list } = await setup();
    list.prefs.filters = ["team", "status"];
    list.views.save("Mine", list.query);
    expect(list.views.layout("Mine")?.filters).toEqual(["team", "status"]);
    list.prefs.filters = null;
    list.applyView("Mine");
    await flushPromises();
    expect(shownKeys(list)).toEqual(["team", "status"]);
  });

  it("a view saved without filters (an older view) shows the default set", async () => {
    const { list } = await setup();
    list.views.save("Old", list.query);
    expect(list.views.layout("Old")?.filters).toBeUndefined();
    list.prefs.filters = ["owner"];
    list.applyView("Old");
    await flushPromises();
    expect(list.prefs.filters).toBeNull();
    expect(shownKeys(list)).toEqual(["status", "owner", "team"]);
  });

  it("the chooser counts the hidden filters: 'More filters (n)', else 'Shown filters'", async () => {
    const { wrapper } = await setup();
    const title = () => wrapper.get("[data-shown-filters] summary").text();
    expect(title()).toBe("Shown filters");
    await row(wrapper, "owner").get("input").setValue(false);
    expect(title()).toBe("More filters (1)");
    await row(wrapper, "team").get("input").setValue(false);
    expect(title()).toBe("More filters (2)");
  });

  it("the open chooser passes axe and names its menu and reset", async () => {
    const { wrapper } = await setup();
    const chooser = wrapper.get("[data-shown-filters]");
    (chooser.element as HTMLDetailsElement).open = true;
    expect(chooser.get("summary").text()).toBe("Shown filters");
    expect(chooser.text()).toContain("Reset shown filters");
    const results = await axe.run(wrapper.element, axeOptions);
    expect(results.violations).toEqual([]);
  });
});
