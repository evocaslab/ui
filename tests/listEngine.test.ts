import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { describe, expect, it, vi } from "vitest";

import {
  activeFilters,
  createSelection,
  defineList,
  listKeyAction,
  queryFromUrl,
  queryToUrl,
  useList,
  useListPrefs,
  useSavedViews,
  type List,
} from "../src";

interface Task {
  id: string;
  title: string;
  status: string;
}

const definition = defineList<Task>({
  id: "test.tasks",
  rowId: (row) => row.id,
  pageSize: 2,
  selectable: true,
  defaultSort: { key: "title", direction: "asc" },
  columns: [
    { key: "title", label: "Title", sortable: true, pinned: true },
    { key: "status", label: "Status", sortable: true },
    { key: "note", label: "Note", visible: false },
  ],
  filters: [
    {
      key: "status",
      label: "Status",
      kind: "multi",
      options: [
        { value: "open", label: "Open" },
        { value: "done", label: "Done" },
      ],
    },
  ],
});

const memory = (): Pick<Storage, "getItem" | "setItem"> => {
  const data = new Map<string, string>();
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) };
};

describe("list query in the URL", () => {
  it("reads defaults from an empty URL", () => {
    expect(queryFromUrl(definition, {})).toEqual({
      page: 1,
      q: "",
      sort: { key: "title", direction: "asc" },
      filters: {},
    });
  });

  it("round trips search, sort, page and filters, leaving defaults out", () => {
    const query = queryFromUrl(definition, { page: "3", q: "a", sort: "-status", "f.status": "open,done" });
    expect(query.sort).toEqual({ key: "status", direction: "desc" });
    expect(query.filters).toEqual({ status: ["open", "done"] });
    expect(queryToUrl(definition, query)).toEqual({ page: "3", q: "a", sort: "-status", "f.status": "open,done" });
    expect(queryToUrl(definition, queryFromUrl(definition, {}))).toEqual({});
  });

  it("drops what a hand-edited URL got wrong", () => {
    const query = queryFromUrl(definition, { page: "-4", sort: "nope", "f.status": "bogus", "f.ghost": "x" });
    expect(query).toEqual({ page: 1, q: "", sort: { key: "title", direction: "asc" }, filters: {} });
  });

  it("keeps an explicit unsorted list apart from the default", () => {
    const query = queryFromUrl(definition, { sort: "" });
    expect(query.sort).toBeNull();
    expect(queryToUrl(definition, query)).toEqual({ sort: "" });
  });

  it("names the active filters with option labels", () => {
    const query = queryFromUrl(definition, { q: "fix", "f.status": "open,done" });
    expect(activeFilters(definition, query)).toEqual([
      { key: "q", label: "Search", text: "fix" },
      { key: "status", label: "Status", text: "Open, Done" },
    ]);
  });
});

describe("selection", () => {
  it("selects ids and the page, with an indeterminate state", () => {
    const selection = createSelection();
    selection.toggle("a");
    expect(selection.pageState(["a", "b"])).toBe("some");
    selection.togglePage(["a", "b"]);
    expect(selection.pageState(["a", "b"])).toBe("all");
    selection.togglePage(["a", "b"]);
    expect(selection.pageState(["a", "b"])).toBe("none");
    expect(selection.any.value).toBe(false);
  });

  it("shift-selects a range from the last toggled row, in either direction", () => {
    const ids = ["a", "b", "c", "d", "e"];
    const selection = createSelection();
    selection.toggleRange(ids, "b");
    expect(selection.isSelected("b")).toBe(true);
    selection.toggleRange(ids, "d");
    expect(ids.filter((id) => selection.isSelected(id))).toEqual(["b", "c", "d"]);
    selection.toggle("e");
    selection.toggleRange(ids, "a");
    expect(ids.filter((id) => selection.isSelected(id))).toEqual(["a", "b", "c", "d", "e"]);
    selection.toggle("c");
    selection.toggleRange(ids, "e");
    expect(ids.filter((id) => selection.isSelected(id))).toEqual(["a", "b"]);
    selection.clear();
    selection.toggleRange(ids, "d");
    expect(ids.filter((id) => selection.isSelected(id))).toEqual(["d"]);
  });

  it("selects all matching and counts the exclusions off", () => {
    const query = queryFromUrl(definition, { q: "x" });
    const selection = createSelection();
    selection.selectAllMatching();
    expect(selection.count(40)).toBe(40);
    selection.toggle("b");
    expect(selection.isSelected("b")).toBe(false);
    expect(selection.isSelected("c")).toBe(true);
    expect(selection.count(40)).toBe(39);
    expect(selection.target(query)).toEqual({ mode: "matching", query, excluded: ["b"] });
    selection.clear();
    expect(selection.target(query)).toEqual({ mode: "ids", ids: [] });
  });
});

describe("saved views and preferences", () => {
  it("saves a view without its page, replaces by name and survives a reload", () => {
    const storage = memory();
    const first = useSavedViews("t", storage);
    first.save("Open", { ...queryFromUrl(definition, { page: "4", "f.status": "open" }) });
    first.save("Open", { ...queryFromUrl(definition, { "f.status": "done" }) });
    expect(first.views.value).toHaveLength(1);
    const again = useSavedViews("t", storage);
    expect(again.query("Open")).toEqual({ page: 1, q: "", sort: { key: "title", direction: "asc" }, filters: { status: ["done"] } });
    again.remove("Open");
    expect(useSavedViews("t", storage).views.value).toEqual([]);
  });

  it("ignores broken stored data and works without storage", () => {
    const storage = { getItem: () => "{not json", setItem: () => undefined };
    expect(useSavedViews("t", storage).views.value).toEqual([]);
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    const views = useSavedViews("t", broken);
    expect(() => views.save("x", queryFromUrl(definition, {}))).not.toThrow();
  });

  it("starts with the definition's hidden columns, never hides a pinned one and remembers choices", async () => {
    const storage = memory();
    const prefs = useListPrefs(definition, storage);
    expect(prefs.hidden).toEqual(["note"]);
    prefs.density = "compact";
    prefs.view = "cards";
    await flushPromises();
    const again = useListPrefs(definition, storage);
    expect(again.density).toBe("compact");
    expect(again.view).toBe("cards");
    storage.setItem("ui.list.prefs.v1.test.tasks", JSON.stringify({ hidden: ["title", "ghost", "status"], density: "weird" }));
    const clean = useListPrefs(definition, storage);
    expect(clean.hidden).toEqual(["status"]);
    expect(clean.density).toBe("comfortable");
  });
});

describe("keys", () => {
  const press = (key: string, init: KeyboardEventInit = {}, target?: HTMLElement) => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, ...init });
    if (target) Object.defineProperty(event, "target", { value: target });
    return listKeyAction(event);
  };

  it("maps j k x / Enter", () => {
    expect(press("j")).toBe("next");
    expect(press("k")).toBe("previous");
    expect(press("ArrowDown")).toBe("next");
    expect(press("ArrowUp")).toBe("previous");
    expect(press("x")).toBe("toggle");
    expect(press("/")).toBe("search");
    expect(press("Escape")).toBe("clear");
    expect(press("Enter")).toBe("open");
    expect(press("a")).toBeNull();
  });

  it("stays out of the way of typing, modifiers and buttons", () => {
    expect(press("j", {}, document.createElement("input"))).toBeNull();
    expect(press("j", { ctrlKey: true })).toBeNull();
    expect(press("Enter", {}, document.createElement("button"))).toBeNull();
    expect(press("Enter", {}, document.createElement("a"))).toBeNull();
    expect(press("j", {}, document.createElement("textarea"))).toBeNull();
    expect(press("j", { altKey: true })).toBeNull();
    expect(press("j", { metaKey: true })).toBeNull();
  });
});

async function mountList(url: string, rows: Task[], total = rows.length, onSearch?: () => void) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(url);
  const open = vi.fn();
  const loading = ref(false);
  const error = ref<unknown>(null);
  const data = ref<readonly Task[]>(rows);
  let list!: List<Task>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: data, total: ref(total), loading, error }, { onOpen: open, ...(onSearch && { onSearch }) });
      return () => h("div");
    },
  });
  mount(Host, { global: { plugins: [router] } });
  return { router, list, open, data, loading, error };
}

const tasks: Task[] = [
  { id: "1", title: "A", status: "open" },
  { id: "2", title: "B", status: "done" },
];

describe("useList", () => {
  it("holds the query in the URL and goes back to page 1 when a filter changes", async () => {
    const { router, list } = await mountList("/?page=3", tasks, 9);
    expect(list.query.page).toBe(3);
    expect(list.pages.value).toBe(5);
    list.setFilter("status", ["open"]);
    await flushPromises();
    expect(list.query.page).toBe(1);
    expect(router.currentRoute.value.query).toEqual({ "f.status": "open" });
    list.clearFilters();
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({});
  });

  it("cycles a sortable column: ascending, descending, default", async () => {
    const { list } = await mountList("/", tasks);
    list.toggleSort("status");
    expect(list.query.sort).toEqual({ key: "status", direction: "asc" });
    list.toggleSort("status");
    expect(list.query.sort).toEqual({ key: "status", direction: "desc" });
    list.toggleSort("status");
    expect(list.query.sort).toEqual({ key: "title", direction: "asc" });
    list.toggleSort("note");
    expect(list.query.sort).toEqual({ key: "title", direction: "asc" });
  });

  it("tells loading, error, empty, no-results and ready apart", async () => {
    const { list, data, loading, error } = await mountList("/", []);
    expect(list.status.value).toBe("empty");
    list.setFilter("status", ["open"]);
    expect(list.status.value).toBe("no-results");
    expect(list.active.value[0]?.text).toBe("Open");
    loading.value = true;
    expect(list.status.value).toBe("loading");
    loading.value = false;
    error.value = new Error("x");
    expect(list.status.value).toBe("error");
    error.value = null;
    data.value = tasks;
    expect(list.status.value).toBe("ready");
  });

  it("clears the selection when the filters change", async () => {
    const { list } = await mountList("/", tasks, 40);
    list.selection.selectAllMatching();
    list.setFilter("status", ["done"]);
    await flushPromises();
    expect(list.selection.any.value).toBe(false);
  });

  it("moves with j and k, selects with x, opens with Enter and searches with /", async () => {
    const search = vi.fn();
    const { list, open } = await mountList("/", tasks, tasks.length, search);
    const press = (key: string) => list.onKeydown(new KeyboardEvent("keydown", { key, cancelable: true }));
    press("j");
    expect(list.focusedId.value).toBe("1");
    press("j");
    press("j");
    expect(list.focusedId.value).toBe("2");
    press("x");
    expect(list.selection.isSelected("2")).toBe(true);
    press("Enter");
    expect(open).toHaveBeenCalledWith(tasks[1]);
    press("k");
    expect(list.focusedId.value).toBe("1");
    press("ArrowDown");
    expect(list.focusedId.value).toBe("2");
    press("ArrowUp");
    expect(list.focusedId.value).toBe("1");
    press("/");
    expect(search).toHaveBeenCalledOnce();
  });

  it("applies a saved view from the first page and offers only the row actions that apply", async () => {
    const { list } = await mountList("/?page=2", tasks, 9);
    list.setFilter("status", ["done"]);
    list.views.save("Done", list.query);
    list.clearFilters();
    list.applyView("Done");
    expect(list.query.filters).toEqual({ status: ["done"] });
    expect(list.query.page).toBe(1);
    expect(list.actionsFor(tasks[0] as Task)).toEqual([]);
  });
});
