import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import {
  defineList,
  browserSavedViewsStore,
  UiListToolbar,
  UiSavedViewsMenu,
  useList,
  useSavedViews,
  type List,
  type SavedViewsStore,
} from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
}

const definition = defineList<Row>({
  id: "test.default",
  rowId: (row) => row.id,
  columns: [{ key: "id", label: "Id", pinned: true, sortable: true }],
  defaultSort: { key: "id", direction: "asc" },
  filters: [{ key: "status", label: "Status", kind: "select", options: [{ value: "open", label: "Open" }] }],
});

const Menu: Component = UiSavedViewsMenu;
const Toolbar: Component = UiListToolbar;

async function setup(url = "/", options: { seed?: boolean; store?: SavedViewsStore; component?: Component; keep?: boolean } = {}) {
  // `keep`: a second visit in the same browser, with what the first one remembered.
  if (options.keep !== true) localStorage.clear();
  if (options.seed !== false) {
    const views = useSavedViews(definition.id);
    views.save("Open", { page: 1, q: "", sort: null, filters: { status: ["open"] } });
    views.setDefault("Open");
  }
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(url);
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) }, options.store === undefined ? {} : { viewsStore: options.store });
      return () => h(options.component ?? Menu, { list });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list };
}

afterEach(cleanup);

describe("last used vs default", () => {
  /** Use a second view and another layout than the default's, then leave the page. */
  async function useAnotherView() {
    const first = await setup("/", { seed: false });
    first.list.prefs.view = "table";
    first.list.views.save("Mine", first.list.query);
    first.list.prefs.view = "cards";
    first.list.setFilter("status", ["open"]);
    first.list.views.save("Cards", first.list.query);
    first.list.applyView("Cards");
    first.list.prefs.density = "compact";
    await flushPromises();
    cleanup();
  }

  it("a visit without a chosen view opens the default, not the view used last", async () => {
    await useAnotherView();
    const { list } = await setup("/", { seed: false, keep: true });
    expect(list.views.defaultName.value).toBe("Mine");
    expect(list.activeView.value).toBe("Mine");
    expect(list.query.filters.status).toBeUndefined();
    expect(list.prefs.view).toBe("table");
  });

  it("a link with its own query keeps the layout used last", async () => {
    await useAnotherView();
    const { list } = await setup("/?q=abc", { seed: false, keep: true });
    expect(list.activeView.value).toBeNull();
    expect(list.prefs.view).toBe("cards");
    expect(list.prefs.density).toBe("compact");
  });
});

describe("default view", () => {
  it("is applied when the URL has no list keys", async () => {
    const { list } = await setup("/");
    expect(list.query.filters.status).toEqual(["open"]);
  });

  it("is applied when only page is in the URL", async () => {
    const { list } = await setup("/?page=2");
    expect(list.query.filters.status).toEqual(["open"]);
  });

  it.each(["/?q=abc", "/?sort=-id", "/?f.status=open", "/?sort="])("is not applied for %s", async (url) => {
    const { list } = await setup(url);
    if (url === "/?f.status=open") expect(list.query.filters.status).toEqual(["open"]);
    else expect(list.query.filters.status).toBeUndefined();
  });

  it("uses a custom viewsStore for views and the default", async () => {
    const calls: string[] = [];
    const inner = browserSavedViewsStore();
    const store: SavedViewsStore = {
      read: (id) => {
        calls.push("read");
        return inner.read(id);
      },
      write: (id, views) => inner.write(id, views),
      readDefault: (id) => {
        calls.push("readDefault");
        return inner.readDefault?.(id) ?? null;
      },
      writeDefault: (id, name) => inner.writeDefault?.(id, name),
    };
    const { list } = await setup("/", { store });
    expect(calls).toEqual(["read", "readDefault"]);
    expect(list.query.filters.status).toEqual(["open"]);
  });
});

describe("savedViews default", () => {
  it("round-trips and is cleared when the view is removed", () => {
    localStorage.clear();
    const views = useSavedViews("t.rt");
    views.save("A", { page: 1, q: "x", sort: null, filters: {} });
    views.setDefault("A");
    expect(useSavedViews("t.rt").defaultName.value).toBe("A");
    views.setDefault("missing");
    expect(views.defaultName.value).toBe("A");
    views.remove("A");
    expect(views.defaultName.value).toBeNull();
    expect(useSavedViews("t.rt").defaultName.value).toBeNull();
  });
});

describe("savedViews default rules", () => {
  const q = { page: 1, q: "", sort: null, filters: {} };

  it("makes the first saved view the default and keeps it when more are saved", () => {
    localStorage.clear();
    const views = useSavedViews("t.first");
    expect(views.defaultName.value).toBeNull();
    views.save("A", q);
    expect(views.defaultName.value).toBe("A");
    views.save("B", q);
    expect(views.defaultName.value).toBe("A");
    expect(useSavedViews("t.first").defaultName.value).toBe("A");
  });

  it("ignores a clear while views exist, and a saved filter never becomes the default", () => {
    localStorage.clear();
    const views = useSavedViews("t.clear");
    views.saveFilters("F", q);
    expect(views.defaultName.value).toBeNull();
    views.save("A", q);
    views.setDefault(null);
    expect(views.defaultName.value).toBe("A");
  });

  it("moves the default to the oldest view left when the default is removed, and says so", () => {
    localStorage.clear();
    const views = useSavedViews("t.del");
    views.save("A", q);
    views.save("B", q);
    views.save("C", q);
    views.setDefault("B");
    views.remove("B");
    expect(views.defaultName.value).toBe("A");
    expect(views.defaultChange.value).toEqual({ from: "B", to: "A" });
    expect(useSavedViews("t.del").defaultName.value).toBe("A");
    views.dismissDefaultChange();
    expect(views.defaultChange.value).toBeNull();
    views.remove("C");
    expect(views.defaultChange.value).toBeNull();
  });

  it("has no default once the last view is removed", () => {
    localStorage.clear();
    const views = useSavedViews("t.none");
    views.save("A", q);
    views.remove("A");
    expect(views.defaultName.value).toBeNull();
    expect(views.defaultChange.value).toBeNull();
  });

  it("picks the first view of an async store once it has read", async () => {
    const store = {
      read: () => Promise.resolve([{ name: "A", query: { q: "", sort: null, filters: {} } }]),
      write: () => undefined,
      readDefault: () => Promise.resolve(null),
      writeDefault: () => undefined,
    };
    const views = useSavedViews("t.async", store);
    await flushPromises();
    expect(views.defaultName.value).toBe("A");
  });
});

describe("resetToDefault", () => {
  it("restores the default view and hides the button when there", async () => {
    const { wrapper, list } = await setup("/", { component: Toolbar });
    expect(wrapper.find("[data-reset-default]").exists()).toBe(false);
    list.setFilter("status", []);
    await flushPromises();
    expect(wrapper.find("[data-reset-default]").exists()).toBe(true);
    await wrapper.find("[data-reset-default]").trigger("click");
    await flushPromises();
    expect(list.query.filters.status).toEqual(["open"]);
    expect(wrapper.find("[data-reset-default]").exists()).toBe(false);
  });

  it("falls back to the definition's defaults without a default view", async () => {
    const { list } = await setup("/?sort=-id", { seed: false });
    expect(list.canResetToDefault.value).toBe(true);
    list.resetToDefault();
    await flushPromises();
    expect(list.query.sort).toEqual({ key: "id", direction: "asc" });
    expect(list.canResetToDefault.value).toBe(false);
  });
});

describe("default mark in the menu", () => {
  it("sets, moves and clears the mark by button, and has no axe violations", async () => {
    const { wrapper, list } = await setup("/");
    list.views.save("Two", { page: 1, q: "b", sort: null, filters: {} });
    await flushPromises();
    const marks = () => wrapper.findAll("[data-view-default]");
    expect(marks().map((mark) => mark.attributes("aria-pressed"))).toEqual(["true", "false"]);
    await marks()[1]?.trigger("click");
    expect(list.views.defaultName.value).toBe("Two");
    expect(marks().map((mark) => mark.attributes("aria-pressed"))).toEqual(["false", "true"]);
    const results = await axe.run(wrapper.element, axeOptions);
    expect(results.violations).toEqual([]);
    // Pressing the mark of the default does not clear it: with a view there is always one default.
    await marks()[1]?.trigger("click");
    expect(list.views.defaultName.value).toBe("Two");
  });
});
