// UiListWidget with a list (`useListWidget`): the same definition as the full page, the link that opens the same filter,
// and the states of one widget. Its weight is a line of tests/entryBudgets.json (tests/entryPoints.test.ts).
import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref, shallowRef, type Component, type Ref } from "vue";
import { createMemoryHistory, createRouter, type Router } from "vue-router";

import { applyListQuery, defineList, UiListWidget, useClientList, useListWidget, type List, type ListDefinition, type ListWidget, type ListWidgetQuery, type UseListWidgetOptions } from "../src";
import { cleanup, mountAttached, runAxe, settleAxe } from "./helpers";

interface Item {
  id: string;
  title: string;
  owner: string;
  status: string;
}

const items: Item[] = Array.from({ length: 30 }, (_, at) => ({ id: String(at), title: `Item ${String(at)}`, owner: at % 2 === 0 ? "Ann" : "Ben", status: at % 3 === 0 ? "open" : "done" }));

const definition = defineList<Item>({
  id: "test.widget",
  rowId: (row) => row.id,
  defaultSort: { key: "title", direction: "asc" },
  columns: [
    { key: "title", label: "Title", sortable: true, pinned: true },
    { key: "owner", label: "Owner", sortable: true },
    { key: "status", label: "Status" },
  ],
  filters: [
    { key: "status", label: "Status", kind: "multi", options: [{ value: "open", label: "Open" }, { value: "done", label: "Done" }] },
    { key: "made", label: "Made", kind: "date-range" },
  ],
});

let router: Router;
beforeEach(async () => {
  localStorage.clear();
  router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }, { path: "/items", name: "items", component: { render: () => null } }] });
  await router.push("/?q=not-mine");
});
afterEach(async () => {
  vi.useRealTimers();
  await settleAxe();
  cleanup();
});

type Options = Omit<UseListWidgetOptions<Item>, "source"> & Partial<Pick<UseListWidgetOptions<Item>, "source">>;
const local: UseListWidgetOptions<Item>["source"] = (query) => {
  const found = (): { rows: Item[]; total: number } => applyListQuery(items, definition, query.value);
  return { rows: shallowRef(found().rows), total: ref(found().total) };
};

function show(options: Options = {}, props: Record<string, unknown> = {}, shown: ListDefinition<Item> = definition) {
  let list!: ListWidget;
  const Host = defineComponent({
    setup() {
      list = useListWidget(shown, { source: local, ...options });
      return () => h(UiListWidget, { title: "Waiting", list, to: "/items", ...props });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  return { wrapper, list };
}

/** A server the test answers by hand. */
function server() {
  const source = { rows: shallowRef<readonly Item[]>([]), total: ref(0), loading: ref(true), error: ref<unknown>(null) };
  return {
    source,
    ask: (): void => void (source.loading.value = true),
    async answer(rows: readonly Item[], total = rows.length): Promise<void> {
      Object.assign(source.rows, { value: rows });
      source.total.value = total;
      source.error.value = null;
      source.loading.value = false;
      await flushPromises();
    },
    async fail(error: unknown = "No answer."): Promise<void> {
      source.error.value = error;
      source.loading.value = false;
      await flushPromises();
    },
  };
}

/** The full page at the widget's link, from the same definition. */
async function openPage(href: string, shown: ListDefinition<Item> = definition): Promise<List<Item>> {
  await router.push(href);
  let page!: List<Item>;
  mountAttached(defineComponent({ setup() { page = useClientList(shown, items); return () => null; } }), { global: { plugins: [router] } });
  await flushPromises();
  return page;
}

describe("one definition for the page and the widget", () => {
  it("shows the top 5 rows, the total for the filter and the filter in words", () => {
    const { wrapper } = show({ query: { filters: { status: ["open"] } } });
    expect(wrapper.findAll("li")).toHaveLength(5);
    expect(wrapper.get("[data-widget-total]").text()).toContain("10");
    expect(wrapper.text()).toContain("Filtered by Status: Open");
    expect(wrapper.get("li").text()).toContain("Owner: Ann");
  });

  it.each<[string, ListWidgetQuery]>([
    ["a filter and a sort", { filters: { status: ["open"] }, sort: { key: "owner", direction: "desc" } }],
    ["an excluded value", { exclude: { status: ["open"] } }],
    ["a search", { q: "item 1" }],
    ["nothing", {}],
    ["a value the filter does not know", { filters: { status: ["lost"] } }],
  ])("links to the page with the same filter, sort, total and first rows: %s", async (_, query) => {
    const { wrapper, list } = show({ query });
    const page = await openPage(wrapper.get(".ui-list-widget__all").attributes("href") ?? "");
    expect(page.total.value).toBe(list.total.value);
    expect(page.rows.value.slice(0, 5).map((row) => row.id)).toEqual(list.rows.value.map((row) => row.id));
  });

  it("links past the page's first-visit filters when the widget has none", async () => {
    const preset = defineList<Item>({ ...definition, defaultQuery: { filters: { status: ["open"] } } });
    for (const shown of [preset, { ...preset, defaultSort: undefined }] as ListDefinition<Item>[]) {
      const { wrapper, list } = show({}, {}, shown);
      const page = await openPage(wrapper.get(".ui-list-widget__all").attributes("href") ?? "", shown);
      expect([list.total.value, page.total.value]).toEqual([30, 30]);
      cleanup();
    }
  });

  it("keeps the route's own query and takes a route by name", () => {
    const { wrapper } = show({ query: { q: "a" } }, { to: { name: "items", query: { tab: "mine" } } });
    expect(wrapper.get(".ui-list-widget__all").attributes("href")).toBe("/items?tab=mine&q=a");
  });

  it("never reads or writes the address", async () => {
    const { wrapper, list } = show({ query: { filters: { status: ["done"] } } });
    await list.refresh();
    await flushPromises();
    expect(list.total.value).toBe(20);
    expect(wrapper.text()).not.toContain("not-mine");
    expect(router.currentRoute.value.fullPath).toBe("/?q=not-mine");
  });

  it.each([
    [undefined, 5],
    [3, 3],
    [50, 10],
    [-1, 0],
    [Number.NaN, 5],
  ])("top %s shows %i rows", (top, count) => {
    const { wrapper } = show({ top });
    expect(wrapper.findAll("li")).toHaveLength(count);
    expect(wrapper.get(".ui-list-widget__all").text()).toContain("View all 30");
  });

  it("takes its fields from definition.widget, at most 3, and links a row to its page", async () => {
    const navigate = vi.fn();
    const { wrapper } = show({}, { navigate }, { ...definition, rowHref: (row) => `/items/${row.id}`, widget: { columns: ["owner", "title", "gone", "status"] } });
    const row = wrapper.get("li a");
    expect(row.attributes("href")).toBe("/items/0");
    expect(row.get(".ui-list-widget__name").text()).toBe("Ann");
    expect(row.findAll(".ui-list-widget__field").map((field) => field.text())).toEqual(["Title: Item 0", "Status: open"]);
    await row.trigger("click", { ctrlKey: true });
    expect(navigate).not.toHaveBeenCalled();
    await row.trigger("click");
    expect(navigate).toHaveBeenCalledWith("/items/0");
  });

  it("asks for and links to the top rows when it is given the query of a later page", () => {
    const later = { q: "item", page: 3, size: 50, filters: {}, sort: { key: "title", direction: "asc" as const } };
    let page = 0;
    const source: typeof local = (query) => {
      page = query.value.page;
      return typeof local === "function" ? local(query) : local;
    };
    const { wrapper } = show({ query: later, source });
    expect(page).toBe(1);
    expect(wrapper.findAll("li")).toHaveLength(5);
    expect(wrapper.get(".ui-list-widget__all").attributes("href")).toBe("/items?q=item");
  });

  it("names a date range in words", () => {
    expect(show({ query: { filters: { made: ["last-7d"] } } }).wrapper.text()).toContain("Made: Last 7 days");
  });
});

describe("states of one widget", () => {
  it("loading keeps the place of the rows and shows no count", async () => {
    const api = server();
    const { wrapper } = show({ top: 4, source: api.source });
    expect(wrapper.get("[role=status][aria-busy=true]").findAll(".ui-list-widget__row")).toHaveLength(4);
    expect(wrapper.find("[data-widget-total]").exists()).toBe(false);
    await api.answer(items.slice(0, 4), 30);
    expect(wrapper.find("[aria-busy=true]").exists()).toBe(false);
    expect(wrapper.findAll("li")).toHaveLength(4);
  });

  it("empty is one sentence and keeps the link; top 0 says the count", () => {
    const nobody = { query: { q: "nobody" } };
    const empty = show(nobody).wrapper;
    expect(empty.get(".ui-list__state").text()).toBe("Nothing here right now.");
    expect(empty.get(".ui-list-widget__all").text()).toBe("View all");
    expect(show(nobody, { emptyText: "All done." }).wrapper.get(".ui-list__state").text()).toBe("All done.");
    const count = show({ ...nobody, top: 0 }).wrapper;
    expect(count.find(".ui-list__state").exists()).toBe(false);
    expect(count.get("[data-widget-total]").text()).toContain("Total: 0");
  });

  it("an error stays in its widget, with Retry that loads again", async () => {
    const api = server();
    const refresh = vi.fn(api.ask);
    const { wrapper } = show({ source: api.source, refresh });
    const other = show().wrapper;
    await api.fail();
    expect(wrapper.get("[role=alert]").text()).toContain("No answer.");
    expect(wrapper.find(".ui-list-widget__all").exists()).toBe(true);
    expect(other.find("[role=alert]").exists()).toBe(false);
    await wrapper.get("[role=alert] button").trigger("click");
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(wrapper.find("[aria-busy=true]").exists()).toBe(true);
    await api.answer(items.slice(0, 2));
    expect(wrapper.findAll("li")).toHaveLength(2);
  });

  it("a known total without its rows is no blank body: it loads, or it failed", async () => {
    const api = server();
    api.source.total.value = 12;
    const { wrapper } = show({ source: api.source });
    expect(wrapper.find("[aria-busy=true] .ui-list-widget__row").exists()).toBe(true);
    await api.fail();
    expect(wrapper.find("[role=alert]").exists()).toBe(true);
  });

  it("top 0 keeps its count after a failed refresh", async () => {
    const api = server();
    const { wrapper } = show({ source: api.source, top: 0 });
    await api.answer([], 12);
    await api.fail();
    expect(wrapper.get("[data-widget-total]").text()).toContain("12");
    expect(wrapper.get(".ui-list-widget__notice [role=status]").text()).not.toBe("");
  });

  it("a refresh that rejects is an error too, and never throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { wrapper, list } = show({ source: { rows: shallowRef([]) }, refresh: () => Promise.reject(new Error("raw")) });
    await expect(list.refresh()).resolves.toBeUndefined();
    await flushPromises();
    expect(wrapper.get("[role=alert]").text()).not.toContain("raw");
    vi.restoreAllMocks();
  });

  it("old rows stay after a failed refresh, with the time they are from, until one works", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2027, 0, 2, 14, 5) });
    const api = server();
    const { wrapper, list } = show({ source: api.source, refresh: api.ask });
    await api.answer(items.slice(0, 5), 30);
    expect(wrapper.text()).toMatch(/Updated 0?2:05/u);
    vi.setSystemTime(new Date(2027, 0, 2, 15, 30));
    void list.refresh();
    await api.fail();
    expect(wrapper.findAll("li")).toHaveLength(5);
    expect(wrapper.get(".ui-list-widget__notice [role=status]").text()).toMatch(/^Not updated since 0?2:05/u);
    expect(wrapper.find("[role=alert]").exists()).toBe(false);

    const again = wrapper.get<HTMLButtonElement>(".ui-list-widget__notice button");
    again.element.focus();
    await again.trigger("click");
    expect(again.text()).toBe("Refreshing…");
    await api.answer(items.slice(0, 5), 31);
    expect(wrapper.get(".ui-list-widget__notice").text()).toBe("");
    expect(wrapper.text()).toMatch(/Updated 0?3:30/u);
    expect(document.activeElement).toBe(wrapper.get("h3").element);
  });

  it("uses the data layer's own time of the rows", async () => {
    const api = server();
    const { list } = show({ source: { ...api.source, updatedAt: ref(Date.UTC(2027, 0, 1)) } });
    await api.answer(items.slice(0, 1));
    expect(list.updatedAt.value?.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });

  it("does not show the rows of another filter while the new ones load or after they fail", async () => {
    const api = server();
    const status = ref("open");
    const { wrapper } = show({ source: api.source, query: () => ({ filters: { status: [status.value] } }) });
    await api.answer(items.slice(0, 5), 10);
    status.value = "done";
    api.ask();
    await flushPromises();
    expect(wrapper.find("li").exists()).toBe(false);
    expect(wrapper.find("[data-widget-total]").exists()).toBe(false);
    await api.fail();
    expect(wrapper.find("[role=alert]").exists()).toBe(true);
  });

  it("shows cached rows of another filter at once", async () => {
    const api = server();
    const status = ref("open");
    const { wrapper } = show({ source: api.source, query: () => ({ filters: { status: [status.value] } }) });
    await api.answer(items.slice(0, 5), 10);
    status.value = "done";
    await api.answer(items.slice(5, 7), 2);
    expect(wrapper.findAll("li")).toHaveLength(2);
  });
});

describe("whose rows they are after a change of the query", () => {
  /** A widget with the rows of "open" on screen, and a way to choose another status. */
  async function opened(options: Options = {}, signal: { isPrevious?: Ref<boolean> } = {}) {
    const api = server();
    const status = ref("open");
    const shown = show({ source: { ...api.source, ...signal }, query: () => ({ filters: { status: [status.value] } }), ...options });
    await api.answer(items.slice(0, 5), 10);
    const choose = async (next: string): Promise<void> => {
      status.value = next;
      await flushPromises();
    };
    return { ...shown, api, choose, count: () => shown.wrapper.findAll("li").length };
  }

  it("waits for a data layer that asks later (a debounce)", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { wrapper, api, choose, count } = await opened();
    await choose("done");
    vi.advanceTimersByTime(400);
    await flushPromises();
    expect(count()).toBe(0);
    expect(wrapper.find("[data-widget-total]").exists()).toBe(false);
    api.ask();
    await flushPromises();
    await api.answer(items.slice(0, 5), 20);
    expect(count()).toBe(5);
    expect(wrapper.get("[data-widget-total]").text()).toContain("20");
  });

  it("does not take the end of the older request for an answer from a source that says whose rows it holds", async () => {
    const isPrevious = ref(false);
    const { api, choose, count } = await opened({}, { isPrevious });
    api.ask();
    await flushPromises();
    isPrevious.value = true;
    await choose("done");
    api.source.loading.value = false; // cancelled; the new request is still to come
    await flushPromises();
    expect(count()).toBe(0);
    api.ask();
    await flushPromises();
    isPrevious.value = false;
    await api.answer(items.slice(5, 7));
    expect(count()).toBe(2);
  });

  it("takes the very same rows from a cache at once when the source says so, without the older time", async () => {
    const isPrevious = ref(false);
    const { wrapper, choose, count } = await opened({}, { isPrevious });
    expect(wrapper.find(".ui-list-widget__updated").exists()).toBe(true);
    await choose("done");
    expect(count()).toBe(5);
    expect(wrapper.find(".ui-list-widget__updated").exists()).toBe(false);
  });

  it("shows the failure, not the older rows, when the new query fails", async () => {
    const isPrevious = ref(false);
    const { wrapper, api, choose, count } = await opened({}, { isPrevious });
    isPrevious.value = true;
    await choose("done");
    expect(wrapper.find("[role=alert]").exists()).toBe(false);
    api.ask();
    await flushPromises();
    await api.fail();
    expect(count()).toBe(0);
    expect(wrapper.find("[role=alert]").exists()).toBe(true);
  });

  it("shows the rows again at once when the query goes back before anything was asked", async () => {
    const { choose, count } = await opened();
    await choose("done");
    expect(count()).toBe(0);
    await choose("open");
    expect(count()).toBe(5);
  });

  it("shows cached rows while the data layer loads them again, without a time it does not know", async () => {
    const { wrapper, api, choose, count } = await opened();
    api.source.rows.value = [];
    api.ask();
    await choose("done");
    expect(count()).toBe(0);
    api.source.rows.value = items.slice(5, 7);
    await flushPromises();
    expect(count()).toBe(2);
    expect(wrapper.find(".ui-list-widget__updated").exists()).toBe(false);
  });

  it("leaves a failed refresh behind with the query it was for", async () => {
    const { wrapper, list, api, choose, count } = await opened({ refresh: () => Promise.reject(new Error("raw")) });
    await list.refresh();
    await flushPromises();
    expect(wrapper.get(".ui-list-widget__notice").text()).not.toBe("");
    await choose("done");
    await api.answer(items.slice(5, 7));
    expect(count()).toBe(2);
    expect(wrapper.get(".ui-list-widget__notice").text()).toBe("");
  });

  it("ignores the failure of a refresh that started before the change, and can refresh again", async () => {
    const pending: ((reason: Error) => void)[] = [];
    const { wrapper, list, api, choose, count } = await opened({ refresh: () => new Promise((_, reject) => void pending.push(reject)) });
    const old = list.refresh();
    await choose("done");
    await api.answer(items.slice(5, 7));
    void list.refresh();
    expect(pending).toHaveLength(2);
    pending[0]?.(new Error("late"));
    await old;
    await flushPromises();
    expect(count()).toBe(2);
    expect(wrapper.get(".ui-list-widget__notice [role=status]").text()).toBe("");
  });
});

describe("the link and the route it is given", () => {
  it("drops the list's own parameters of `to` and keeps the others", () => {
    const to = "/items?tab=mine&q=old&sort=-owner&f.status=done&f.status_not=open&page=4&group=owner&sv=Mine&ov=Mine";
    const href = (query: ListWidgetQuery): string | undefined => show({ query }, { to }).wrapper.get(".ui-list-widget__all").attributes("href");
    expect(href({ filters: { status: ["open"] } })).toBe("/items?tab=mine&f.status=open");
    expect(href({})).toBe("/items?tab=mine&sort=title");
  });

  it("drops only the keys with this list's prefix", () => {
    const { wrapper } = show({ query: { q: "a" } }, { to: "/items?q=page&w.q=old&w.page=2" }, { ...definition, urlPrefix: "w." });
    expect(wrapper.get(".ui-list-widget__all").attributes("href")).toBe("/items?q=page&w.q=a");
  });
});

describe("accessibility and the box without a list", () => {
  it("has no axe violations in any state, and no toolbar, paging or checkbox", async () => {
    const failed = server();
    show({ query: { filters: { status: ["open"] } } });
    show({ source: server().source }, { title: "Loading" });
    show({ query: { q: "nobody" } }, { title: "Nobody" });
    show({ source: failed.source }, { title: "Broken" });
    await failed.fail();
    expect((await runAxe(document.body)).violations).toEqual([]);
    expect(document.querySelector("input, select, [class*=toolbar], [class*=pager]")).toBeNull();
  });

  it("needs no router and keeps its slot, status and filters", () => {
    const Box: Component = UiListWidget;
    const wrapper = mountAttached(Box, { props: { title: "Open", status: "empty", active: [{ key: "late", label: "Late", text: "" }] }, slots: { default: () => h("b", "3") } });
    expect(wrapper.find("b").exists()).toBe(true);
    expect(wrapper.text()).toContain("Filtered by Late");
    expect(wrapper.find(".ui-list-widget").exists()).toBe(false);
  });
});
