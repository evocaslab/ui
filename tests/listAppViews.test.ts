import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, watchEffect, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiListToolbar, UiListView, UiQuadrantBoard, useList, useQuadrantItems, viewAllowed, type List } from "../src";
// appViews is internal (not exported from the package), so the test imports it by path.
import { appViews } from "../src/lists/listPrefs";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Task {
  id: string;
  title: string;
  urgent: boolean;
  status: string;
}

const tasks: Task[] = [
  { id: "1", title: "Alpha", urgent: true, status: "open" },
  { id: "2", title: "Beta", urgent: false, status: "done" },
  { id: "3", title: "Gamma", urgent: false, status: "open" },
];
const definition = defineList<Task>({
  id: "test.appviews",
  rowId: (row) => row.id,
  views: [
    { id: "quadrants", label: "Quadrants", icon: "▦" },
    { id: "cards", label: "Shadowed" },
  ],
  columns: [
    { key: "title", label: "Title", pinned: true },
    { key: "status", label: "Status" },
  ],
  filters: [{ key: "status", label: "Status", kind: "multi", options: [{ value: "open", label: "Open" }, { value: "done", label: "Done" }] }],
});
const quadrants = [
  { key: "do", title: "Do now" },
  { key: "plan", title: "Plan" },
];

// `h` cannot infer the row type of a generic component, so they are used as plain components.
const Toolbar: Component = UiListToolbar;
const View: Component = UiListView;
const Board: Component = UiQuadrantBoard;
const KEY = "ui.list.prefs.v1.test.appviews";

async function setup(stored?: unknown) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  localStorage.clear();
  if (stored !== undefined) localStorage.setItem(KEY, JSON.stringify(stored));
  let list!: List<Task>;
  const Host = defineComponent({
    setup() {
      // The app filters (the engine only holds the query): status is the one filter here.
      const rows = ref<readonly Task[]>(tasks);
      list = useList(definition, { rows, total: ref(tasks.length), error: ref(null) });
      watchEffect(() => {
        const wanted = list.query.filters["status"];
        rows.value = wanted === undefined ? tasks : tasks.filter((task) => wanted.includes(task.status));
      });
      const items = useQuadrantItems(list, (row) => ({ id: row.id, title: row.title, quadrant: row.urgent ? "do" : "plan" }));
      return () =>
        h("div", [
          h(Toolbar, { list }),
          h(View, { list, label: "Tasks" }, { "view-quadrants": ({ rows }: { rows: Task[] }) => [h("p", { "data-slot-rows": rows.length }), h(Board, { items: items.value, quadrants })] }),
        ]);
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list };
}

afterEach(cleanup);

describe("app views of a list (definition.views)", () => {
  it("accepts only offered ids; a built-in id is not an app view", () => {
    expect(viewAllowed(definition, "quadrants")).toBe(true);
    expect(viewAllowed(definition, "gantt")).toBe(false);
    expect(viewAllowed(definition, "map")).toBe(false);
    expect(appViews(definition).map((option) => option.id)).toEqual(["quadrants"]);
  });

  it("shows a pressed layout button that renders the view-<id> slot with the rows, and is axe clean", async () => {
    const { wrapper, list } = await setup();
    const button = wrapper.find('[data-group="layout"] [data-view="quadrants"]');
    expect(button.text()).toBe("▦ Quadrants");
    expect(button.attributes("aria-pressed")).toBe("false");
    expect(wrapper.findAll('[data-group="layout"] button').map((b) => b.text())).not.toContain("Shadowed");
    await button.trigger("click");
    expect(list.prefs.view).toBe("quadrants");
    expect(button.attributes("aria-pressed")).toBe("true");
    expect(wrapper.find("table").exists()).toBe(false);
    expect(wrapper.find("[data-slot-rows]").attributes("data-slot-rows")).toBe("3");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
    await wrapper.find('[data-group="layout"] button').trigger("click");
    expect(list.prefs.view).toBe("table");
    expect(wrapper.find("table").exists()).toBe(true);
  });

  it("keeps the app view in the list's prefs and restores it", async () => {
    const first = await setup();
    first.list.prefs.view = "quadrants";
    await flushPromises();
    expect(JSON.parse(localStorage.getItem(KEY) ?? "{}")).toMatchObject({ view: "quadrants" });
    first.wrapper.unmount();
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
    await router.push("/");
    let list!: List<Task>;
    const Host = defineComponent({
      setup() {
        list = useList(definition, { rows: ref(tasks), total: ref(tasks.length), error: ref(null) });
        return () => h(View, { list, label: "Tasks" }, { "view-quadrants": () => h("p", { "data-restored": "" }) });
      },
    });
    const wrapper = mountAttached(Host, { global: { plugins: [router] } });
    await flushPromises();
    expect(list.prefs.view).toBe("quadrants");
    expect(wrapper.find("[data-restored]").exists()).toBe(true);
  });

  it("falls back to the table for a stored view the definition does not offer", async () => {
    const { wrapper, list } = await setup({ view: "gantt" });
    expect(list.prefs.view).toBe("table");
    expect(wrapper.find("table").exists()).toBe(true);
  });

  it("maps the visible rows to quadrant items, so a toolbar filter applies", async () => {
    const { wrapper, list } = await setup({ view: "quadrants" });
    const titles = () => wrapper.findAll(".ui-quad__item").map((item) => item.text());
    expect(wrapper.find('[data-quadrant="do"]').text()).toContain("Alpha");
    expect(titles().join(" ")).toContain("Beta");
    list.query.filters = { status: ["open"] };
    await flushPromises();
    expect(titles().join(" ")).not.toContain("Beta");
    expect(wrapper.findAll(".ui-quad__item")).toHaveLength(2);
    expect(wrapper.find("[data-slot-rows]").attributes("data-slot-rows")).toBe("2");
  });

  it("leaves a row the mapper returns null for off the board", () => {
    const rows = ref(tasks);
    const items = useQuadrantItems({ rows }, (row) => (row.urgent ? { id: row.id, title: row.title, quadrant: "do" } : null));
    expect(items.value.map((item) => item.id)).toEqual(["1"]);
  });
});
