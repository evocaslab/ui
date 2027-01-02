import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import {
  defineList,
  UiListDashboard,
  UiListToolbar,
  UiListView,
  UiListWidget,
  uiListConfigKey,
  useList,
  type List,
} from "../src";
import { highlightParts } from "../src/lists/highlight";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Task {
  id: string;
  title: string;
  status: string;
}

const tasks: Task[] = [
  { id: "1", title: "Alpha", status: "open" },
  { id: "2", title: "Beta", status: "done" },
];
const bulkRun = vi.fn();
// highlightParts is internal (not exported from the package), so the unit test imports it by path.
const definition = defineList<Task>({
  id: "test.views",
  rowId: (row) => row.id,
  boardBy: "status",
  columns: [
    { key: "title", label: "Title", sortable: true, pinned: true },
    { key: "status", label: "Status" },
  ],
  filters: [
    { key: "status", label: "Status", kind: "multi", options: [{ value: "open", label: "Open" }, { value: "done", label: "Done" }] },
  ],
  rowActions: [{ key: "edit", label: "Edit", run: vi.fn() }],
  bulkActions: [{ key: "del", label: "Delete", destructive: true, run: bulkRun }],
});

// `h` cannot infer the row type of a generic component, so the two are used as plain components.
const Toolbar: Component = UiListToolbar;
const View: Component = UiListView;

async function setup(url = "/", rows: Task[] = tasks, total = rows.length) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(url);
  localStorage.clear();
  const error = ref<unknown>(null);
  let list!: List<Task>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref(rows), total: ref(total), error });
      return () => h("div", [h(Toolbar, { list }), h(View, { list, label: "Tasks" })]);
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router], provide: { [uiListConfigKey as symbol]: { text: { search: "Пошук" } } } } });
  return { wrapper, list, error };
}

afterEach(cleanup);

describe("list views", () => {
  for (const view of ["table", "rows", "cards", "board"] as const) {
    it(`renders the ${view} view without axe violations`, async () => {
      const { wrapper, list } = await setup();
      list.prefs.view = view;
      await flushPromises();
      expect(wrapper.text()).toContain("Alpha");
      expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
    });
  }

  it("renders hairline rows with quiet actions and sets data-lines from secondary columns", async () => {
    const { wrapper, list } = await setup();
    list.prefs.view = "rows";
    await flushPromises();
    expect(wrapper.find(".ui-list__rows").exists()).toBe(true);
    expect(wrapper.find(".ui-list__card").exists()).toBe(false);
    const lines = wrapper.findAll("li.ui-list__line");
    expect(lines).toHaveLength(2);
    expect(lines[0]?.attributes("data-lines")).toBe("2");
    // The column's name is there for screen readers; the page shows the value alone.
    expect(lines[0]?.find(".ui-list__line-sub .ui-list__sr").text()).toBe("Status:");
    expect(lines[0]?.find(".ui-list__line-sub").text().replace(/\s+/gu, " ")).toBe("Status: open");
    expect(lines[0]?.find(".ui-list__line-actions button").classes()).toContain("ui-list__btn--quiet");

    // Hiding the only secondary column collapses to a single-line row.
    list.prefs.hidden = ["status"];
    await flushPromises();
    expect(wrapper.findAll("li.ui-list__line")[0]?.attributes("data-lines")).toBe("1");
    expect(wrapper.find(".ui-list__line-sub").exists()).toBe(false);
  });

  it("leaves an empty value out of a row with its separator", async () => {
    const { wrapper, list } = await setup("/", [{ id: "1", title: "Alpha", status: "" }]);
    list.prefs.view = "rows";
    await flushPromises();
    expect(wrapper.get("li.ui-list__line").attributes("data-lines")).toBe("1");
    expect(wrapper.find(".ui-list__line-sub, .ui-list__line-sep").exists()).toBe(false);
  });

  it("groups the board into lanes by the boardBy column", async () => {
    const { wrapper, list } = await setup();
    list.prefs.view = "board";
    await flushPromises();
    expect(wrapper.findAll(".ui-list__lane").map((lane) => lane.attributes("aria-label")).sort()).toEqual(["done", "open"]);
  });

  it("shift+click selects a range of rows and Escape clears the selection", async () => {
    const rows = ["1", "2", "3", "4"].map((id) => ({ id, title: `T${id}`, status: "open" }));
    const { wrapper, list } = await setup("/", rows);
    const boxes = () => wrapper.findAll("tbody input[type=checkbox]");
    await boxes()[0]?.trigger("click");
    await boxes()[2]?.trigger("click", { shiftKey: true });
    expect(rows.map((row) => list.selection.isSelected(row.id))).toEqual([true, true, true, false]);
    await wrapper.find(".ui-list").trigger("keydown", { key: "Escape" });
    expect(list.selection.any.value).toBe(false);
  });

  it("sorts from a column header and reports aria-sort", async () => {
    const { wrapper, list } = await setup();
    await wrapper.find("th button").trigger("click");
    expect(list.query.sort).toEqual({ key: "title", direction: "asc" });
    await flushPromises();
    expect(wrapper.find("th[aria-sort]").attributes("aria-sort")).toBe("ascending");
  });

  it("marks the text the search matched in table cells, case-insensitively, axe clean", async () => {
    const { wrapper, list } = await setup();
    expect(wrapper.findAll("mark")).toHaveLength(0);
    list.query.q = "LPH";
    await flushPromises();
    expect(wrapper.findAll("mark").map((mark) => mark.text())).toEqual(["lph"]);
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("splits text around matches without treating the term as a pattern", () => {
    expect(highlightParts("a.b a.b", ".")).toEqual([
      { text: "a", match: false },
      { text: ".", match: true },
      { text: "b a", match: false },
      { text: ".", match: true },
      { text: "b", match: false },
    ]);
    expect(highlightParts("Alpha", "  ")).toEqual([{ text: "Alpha", match: false }]);
    expect(highlightParts("", "x")).toEqual([{ text: "", match: false }]);
  });

  it("names the active filters when nothing matches, and clears them", async () => {
    const { wrapper, list } = await setup("/?f.status=done", []);
    expect(wrapper.text()).toContain("No match for Status: Done yet.");
    await wrapper.find(".ui-list__state button").trigger("click");
    await flushPromises();
    expect(list.query.filters).toEqual({});
  });

  it("shows the error state with a retry", async () => {
    const { wrapper, error } = await setup();
    error.value = new Error("x");
    await flushPromises();
    const alert = wrapper.find("[role=alert]");
    expect(alert.exists()).toBe(true);
    await alert.find("button").trigger("click");
    expect(wrapper.findComponent(UiListView).emitted("retry")).toHaveLength(1);
  });

  it("offers all matching after the page is selected and hands the target to a bulk action", async () => {
    const { wrapper, list } = await setup("/", tasks, 40);
    await wrapper.find("thead input[type=checkbox]").setValue(true);
    expect(wrapper.text()).toContain("2 selected");
    const all = wrapper.findAll(".ui-list__bulk button").find((button) => button.text().includes("all 40"));
    await all?.trigger("click");
    expect(list.selection.allMatching).toBe(true);
    await wrapper.findAll(".ui-list__bulk button").find((button) => button.text() === "Delete")?.trigger("click");
    expect(bulkRun).toHaveBeenCalledWith(expect.objectContaining({ mode: "matching", excluded: [] }));
  });

  it("filters through the toolbar and removes a chip", async () => {
    const { wrapper, list } = await setup();
    await wrapper.find(".ui-list__pop input[type=checkbox]").setValue(true);
    await flushPromises();
    expect(list.query.filters).toEqual({ status: ["open"] });
    await wrapper.find(".ui-list__chip button").trigger("click");
    await flushPromises();
    expect(list.query.filters).toEqual({});
  });

  it("translates through uiListConfigKey and carries the / shortcut hooks", async () => {
    const { wrapper } = await setup();
    const search = wrapper.find("input[data-list-search]");
    expect(search.attributes("aria-label")).toBe("Пошук");
    expect(search.attributes("aria-keyshortcuts")).toBe("/");
  });

  it("moves focus through rows with j and x selects, from the container", async () => {
    const { wrapper, list } = await setup();
    await wrapper.find(".ui-list").trigger("keydown", { key: "j" });
    await wrapper.find(".ui-list").trigger("keydown", { key: "x" });
    expect(list.selection.isSelected("1")).toBe(true);
    await flushPromises();
    expect(wrapper.find("tbody tr").attributes("data-focused")).toBe("true");
  });

  it("saves, applies and removes a view, and hides a column", async () => {
    const { wrapper, list } = await setup("/?f.status=open");
    await wrapper.find("[data-save-open]").trigger("click");
    await wrapper.find("form input").setValue("Open only");
    await wrapper.find("form").trigger("submit");
    expect(list.views.views.value.map((view) => view.name)).toEqual(["Open only"]);
    const [, columns] = wrapper.findAll(".ui-list__pop").slice(-2);
    await columns?.find("input[type=checkbox]").setValue(false);
    expect(list.prefs.hidden).toContain("status");
    await flushPromises();
    expect(wrapper.findAll("th").map((th) => th.text())).not.toContain("Status");
    await wrapper.find("[aria-label='Remove view Open only']").trigger("click");
    expect(list.views.views.value).toHaveLength(1); // asks first: nothing is removed yet
    await wrapper.find("[data-confirm-remove]").trigger("click");
    expect(list.views.views.value).toEqual([]);
  });
});

describe("dashboard", () => {
  it("shows a widget with the filters it reflects and no axe violations", async () => {
    mountAttached(
      defineComponent({
        render: () =>
          h(UiListDashboard, { label: "Overview" }, () => [
            h(UiListWidget, { title: "Open", active: [{ key: "status", label: "Status", text: "Open" }] }, () => "3"),
            h(UiListWidget, { title: "Broken", status: "error" }),
          ]),
      }),
    );
    expect(document.body.textContent).toContain("Filtered by Status: Open");
    expect(document.querySelector("[role=alert]")).not.toBeNull();
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });
});
