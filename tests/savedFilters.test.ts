// Saved filters next to saved views, and a store that answers later (B-261126-list-ui-saved-filters).
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import {
  DEFAULT_LIST_TEXT,
  defineList,
  uiListConfigKey,
  UiSavedViewsMenu,
  useList,
  useSavedViews,
  type List,
  type SavedView,
  type SavedViewsStore,
} from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
}

const definition = defineList<Row>({
  id: "test.saved.filters",
  rowId: (row) => row.id,
  columns: [
    { key: "id", label: "Id", pinned: true, sortable: true },
    { key: "title", label: "Title", sortable: true },
  ],
  filters: [{ key: "status", label: "Status", kind: "select", options: [{ value: "open", label: "Open" }, { value: "done", label: "Done" }] }],
});

const Menu: Component = UiSavedViewsMenu;

async function setup(options: { url?: string; store?: SavedViewsStore } = {}) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(options.url ?? "/");
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) }, options.store === undefined ? {} : { viewsStore: options.store });
      return () => h(Menu, { list });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list };
}

/** A promise with its resolve and reject at hand, standing in for a server call. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((ok, fail) => {
    resolve = ok;
    reject = fail;
  });
  return { promise, resolve, reject };
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("saved filters", () => {
  it("saved_filter_has_own_icon_and_label", async () => {
    const { wrapper, list } = await setup({ url: "/?f.status=open" });
    list.views.save("Everything", list.query);
    await wrapper.find("[data-save-open]").trigger("click");
    await wrapper.find("form input").setValue("Open ones");
    await wrapper.find("[data-save-filter]").setValue(true);
    await wrapper.find("form").trigger("submit");
    const entries = wrapper.findAll("[data-view-apply]");
    expect(entries).toHaveLength(2);
    const view = entries.find((entry) => entry.text() === "Everything");
    const filter = wrapper.find("[data-saved-filter]");
    expect(filter.attributes("aria-label")).toBe("Saved filter: Open ones");
    expect(filter.text()).toBe("Open ones");
    expect(filter.find("svg[aria-hidden=true] path").attributes("d")).toMatch(/^M15,19\.88/);
    expect(filter.classes()).toContain("ui-views__filter");
    expect(view?.find("svg").exists()).toBe(false);
    expect(view?.attributes("aria-label")).toBeUndefined();
    // A saved filter is never a default view: no star for it.
    expect(wrapper.findAll("[data-view-default]")).toHaveLength(1);
    const results = await axe.run(wrapper.element, axeOptions);
    expect(results.violations).toEqual([]);
  });

  it("takes its accessible name and save button from the list text, so an app translates them", async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
    await router.push("/");
    let list!: List<Row>;
    const Host = defineComponent({
      setup() {
        list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) });
        return () => h(Menu, { list });
      },
    });
    const text = { savedFilter: "Збережений фільтр: {n}", saveFilter: "Зберегти фільтри" };
    const wrapper = mountAttached(Host, { global: { plugins: [router], provide: { [uiListConfigKey]: { text } } } });
    list.views.saveFilters("Відкриті", list.query);
    await flushPromises();
    expect(DEFAULT_LIST_TEXT.savedFilter).toBe("Saved filter: {n}");
    expect(wrapper.find("[data-saved-filter]").attributes("aria-label")).toBe("Збережений фільтр: Відкриті");
    await wrapper.find("[data-save-open]").trigger("click");
    await wrapper.find("[data-save-filter]").setValue(true);
    expect(wrapper.find("form button[type=submit]").text()).toBe("Зберегти фільтри");
  });

  it("stores only the search and filters, and applying keeps the sort and the layout", async () => {
    const { list } = await setup({ url: "/?q=abc&f.status=open&sort=title" });
    list.views.saveFilters("Open abc", list.query);
    const stored = list.views.views.value[0];
    expect(stored).toEqual({ name: "Open abc", kind: "filters", query: { q: "abc", sort: null, filters: { status: ["open"] } } });
    expect(list.views.kind("Open abc")).toBe("filters");
    list.views.save("A view", list.query);
    expect(list.activeView.value).toBe("A view");

    list.setFilter("status", ["done"]);
    list.toggleSort("id");
    list.prefs.view = "cards";
    const sort = JSON.stringify(list.query.sort);
    list.applyView("Open abc");
    await flushPromises();
    expect(list.query.q).toBe("abc");
    expect(list.query.filters.status).toEqual(["open"]);
    expect(JSON.stringify(list.query.sort)).toBe(sort);
    expect(list.prefs.view).toBe("cards");
    // Applying a filter does not make it the active view.
    expect(list.activeView.value).toBe("A view");
  });

  it("reads stored views without a kind as views, and cannot be the default", () => {
    const store = {
      read: (): SavedView[] => [{ name: "Old", query: { q: "", sort: null, filters: {} } }],
      write: () => undefined,
    };
    const views = useSavedViews("t.kind", store);
    expect(views.kind("Old")).toBe("view");
    views.saveFilters("F", { page: 3, q: "x", sort: { key: "id", direction: "asc" }, filters: {} });
    expect(views.query("F")).toEqual({ page: 1, q: "x", sort: null, filters: {} });
    // The only view is the default from the start; a saved filter cannot take the mark.
    expect(views.defaultName.value).toBe("Old");
    views.setDefault("F");
    expect(views.defaultName.value).toBe("Old");
    views.setDefault("Old");
    expect(views.defaultName.value).toBe("Old");
    // Saving a filter over the default's name clears the default.
    views.saveFilters("Old", { page: 1, q: "", sort: null, filters: {} });
    expect(views.defaultName.value).toBeNull();
  });
});

describe("async saved views store", () => {
  it("fills the views when the read resolves, then applies the default view", async () => {
    const read = deferred<SavedView[]>();
    const writes: SavedView[][] = [];
    const store: SavedViewsStore = {
      read: () => read.promise,
      write: (_id, views) => {
        writes.push(views);
        return Promise.resolve();
      },
      readDefault: () => Promise.resolve("Open"),
    };
    const { wrapper, list } = await setup({ store });
    expect(list.views.ready.value).toBe(false);
    expect(list.views.views.value).toEqual([]);
    read.resolve([{ name: "Open", query: { q: "", sort: null, filters: { status: ["open"] } } }]);
    await flushPromises();
    expect(list.views.ready.value).toBe(true);
    expect(list.views.views.value.map((view) => view.name)).toEqual(["Open"]);
    expect(list.views.defaultName.value).toBe("Open");
    expect(list.query.filters.status).toEqual(["open"]);
    expect(wrapper.findAll("[data-view-apply]")).toHaveLength(1);
    expect(writes).toEqual([]);
  });

  it("keeps a save made while reading and writes once the read is in", async () => {
    const read = deferred<SavedView[]>();
    const writes: string[][] = [];
    const store: SavedViewsStore = {
      read: () => read.promise,
      write: (_id, views) => {
        writes.push(views.map((view) => view.name));
        return Promise.resolve();
      },
    };
    const views = useSavedViews("t.async.merge", store);
    views.saveFilters("Mine", { page: 1, q: "x", sort: null, filters: {} });
    expect(writes).toEqual([]);
    read.resolve([{ name: "Server", query: { q: "", sort: null, filters: {} } }]);
    await flushPromises();
    expect(views.views.value.map((view) => view.name)).toEqual(["Server", "Mine"]);
    expect(writes).toEqual([["Server", "Mine"]]);
  });

  it("keeps the views in memory when a write rejects, and reports it in error", async () => {
    const failure = new Error("offline");
    const store: SavedViewsStore = {
      read: () => Promise.resolve([]),
      write: () => Promise.reject(failure),
      writeDefault: () => Promise.reject(failure),
    };
    const views = useSavedViews("t.async.fail", store);
    await flushPromises();
    expect(() => views.save("A", { page: 1, q: "", sort: null, filters: {} })).not.toThrow();
    views.setDefault("A");
    await flushPromises();
    expect(views.views.value.map((view) => view.name)).toEqual(["A"]);
    expect(views.defaultName.value).toBe("A");
    expect(views.error.value).toBe(failure);
  });

  it("writes nothing after a failed read, so the stored list is never replaced", async () => {
    const failure = new Error("server down");
    let writes = 0;
    const store: SavedViewsStore = {
      read: () => Promise.reject(failure),
      write: () => {
        writes += 1;
      },
    };
    const views = useSavedViews("t.async.readfail", store);
    await flushPromises();
    expect(views.ready.value).toBe(true);
    expect(views.error.value).toBe(failure);
    views.save("A", { page: 1, q: "", sort: null, filters: {} });
    expect(views.views.value.map((view) => view.name)).toEqual(["A"]);
    expect(writes).toBe(0);
  });

  it("keeps a sync store synchronous: ready at once and every write right away", () => {
    const writes: string[][] = [];
    const store: SavedViewsStore = {
      read: () => [],
      write: (_id, views) => {
        writes.push(views.map((view) => view.name));
      },
    };
    const views = useSavedViews("t.sync", store);
    expect(views.ready.value).toBe(true);
    views.save("A", { page: 1, q: "", sort: null, filters: {} });
    expect(writes).toEqual([["A"]]);
    expect(views.error.value).toBeNull();
  });
});
