import { flushPromises, type VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref, watch, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import {
  defineList,
  emptyQuery,
  UiListToolbar,
  UiListView,
  useList,
  useSavedViews,
  viewQuery,
  type ExportAdapter,
  type ExportJob,
  type ExportJobsStore,
  type List,
  type ListDefinition,
  type ListQuery,
  type UseListOptions,
} from "../src";
import { cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
  name: string;
}

const rows: Row[] = ["A", "B", "C", "D", "E"].map((name, index) => ({ id: String(index + 1), name }));

const base: ListDefinition<Row> = {
  id: "test.faults",
  rowId: (row) => row.id,
  pageSize: 2,
  columns: [
    { key: "name", label: "Name", sortable: true },
    { key: "id", label: "Id" },
  ],
};

beforeEach(() => {
  localStorage.clear();
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

interface Setup {
  definition?: ListDefinition<Row>;
  url?: string;
  fetchPage?: (query: ListQuery) => Promise<readonly Row[]>;
  options?: UseListOptions<Row>;
  component?: Component;
  slots?: Record<string, () => unknown>;
}

async function setup({ definition = base, url = "/", fetchPage, options = {}, component, slots }: Setup = {}): Promise<{ wrapper: VueWrapper; list: List<Row> }> {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(url);
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      const source = { rows: ref(rows.slice(0, 2)), total: ref(rows.length), error: ref<unknown>(null), ...(fetchPage === undefined ? {} : { fetchPage }) };
      list = useList(definition, source, options);
      return () => (component === undefined ? h("div") : h(component, { list, label: "Rows" }, slots));
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list };
}

const Toolbar: Component = UiListToolbar;
const View: Component = UiListView;

function adapterFor(count: number): ExportAdapter {
  let started = 0;
  return {
    estimate: async () => Promise.resolve({ count, limit: undefined }),
    start: async () => {
      started += 1;
      return Promise.resolve({ jobId: `job-${String(started)}` });
    },
    status: vi.fn(async () => Promise.resolve({ state: "running" as const, done: 0, total: count })),
    cancel: async () => Promise.resolve(),
  };
}

function memoryStore(): ExportJobsStore {
  let saved: ExportJob[] = [];
  return { read: () => saved, write: (_id, jobs) => void (saved = jobs) };
}

describe("sorting and paging", () => {
  it("toggles a descending default sort to ascending and back", async () => {
    const { list } = await setup({ definition: { ...base, defaultSort: { key: "name", direction: "desc" } } });
    list.toggleSort("name");
    expect(list.query.sort).toEqual({ key: "name", direction: "asc" });
    list.toggleSort("name");
    expect(list.query.sort).toEqual({ key: "name", direction: "desc" });
  });

  it("goes back to page 1 on a new search scope", async () => {
    const { list } = await setup({ definition: { ...base, searchIn: [{ key: "name", label: "Name" }] }, url: "/?q=a&page=2" });
    expect(list.query.page).toBe(2);
    list.query.qIn = "name";
    await flushPromises();
    expect(list.query.page).toBe(1);
  });
});

describe("saved views", () => {
  const grouped: ListDefinition<Row> = { ...base, groupBy: ["name", "id"], defaultGroup: "name" };

  it("keeps the grouping out of what a view holds", () => {
    expect(viewQuery(grouped, emptyQuery(grouped))).toEqual({});
  });

  it("keeps the error of a failed save when the later default write succeeds", async () => {
    const failure = new Error("refused");
    const views = useSavedViews("test.faults.error", {
      read: () => [],
      write: async () => Promise.reject(failure),
      readDefault: () => null,
      writeDefault: async () => Promise.resolve(),
    });
    views.save("Mine", emptyQuery(base));
    await flushPromises();
    expect(views.error.value).toBe(failure);
  });

  it("clears the error once the failed write succeeds again", async () => {
    let refuse = true;
    const views = useSavedViews("test.faults.retry", {
      read: () => [],
      write: async () => (refuse ? Promise.reject(new Error("refused")) : Promise.resolve()),
    });
    views.save("Mine", emptyQuery(base));
    await flushPromises();
    refuse = false;
    views.save("Mine", emptyQuery(base));
    await flushPromises();
    expect(views.error.value).toBeNull();
  });

  it("offers no reset for an unsaveable filter or another order of the filter keys", async () => {
    const definition: ListDefinition<Row> = {
      ...base,
      filters: [
        { key: "a", label: "A", kind: "text" },
        { key: "b", label: "B", kind: "text" },
        { key: "live", label: "Live", kind: "text", saveable: false },
      ],
      defaultQuery: { filters: { a: ["1"], b: ["2"] } },
    };
    const { list } = await setup({ definition });
    expect(list.canResetToDefault.value).toBe(false);
    list.query.filters = { b: ["2"], a: ["1"], live: ["x"] };
    expect(list.canResetToDefault.value).toBe(false);
    list.setFilter("a", ["9"]);
    expect(list.canResetToDefault.value).toBe(true);
  });

  it("saves the layout the URL shows", async () => {
    const { list } = await setup({ definition: { ...base, urlView: { key: "view" } }, url: "/?view=cards" });
    expect(list.view.value).toBe("cards");
    list.views.save("Mine", list.query);
    expect(list.views.layout("Mine")?.view).toBe("cards");
    list.applyView("Mine");
    await flushPromises();
    expect(list.modified.value).toBe(false);
  });
});

describe("list view and toolbar", () => {
  it("renders the actions slot without row actions", async () => {
    const { wrapper } = await setup({ component: View, slots: { actions: () => h("button", { type: "button", class: "mine" }, "Mine") } });
    expect(wrapper.findAll("tbody .mine")).toHaveLength(2);
    expect(wrapper.findAll("thead th")).toHaveLength(3);
  });

  it("shows the first column once on a card when none is pinned", async () => {
    const { wrapper, list } = await setup({ component: View });
    list.prefs.view = "cards";
    await flushPromises();
    const card = wrapper.get(".ui-list__card");
    expect(card.findAll("div").map((field) => field.text())).toEqual(["Id: 1"]);
  });

  it("offers only the filters that apply to the layout, and keeps the others' choice", async () => {
    const definition: ListDefinition<Row> = {
      ...base,
      filters: [
        { key: "a", label: "A", kind: "text" },
        { key: "cards", label: "Cards only", kind: "text", modes: ["cards"] },
        { key: "b", label: "B", kind: "text" },
      ],
    };
    const { wrapper, list } = await setup({ definition, component: Toolbar });
    expect(wrapper.findAll("[data-shown-filters] [data-column]").map((item) => item.attributes("data-column"))).toEqual(["a", "b"]);
    expect(wrapper.get("[data-shown-filters] summary").text()).toBe("Shown filters");
    await wrapper.get('[data-shown-filters] [data-column="b"] input').setValue(false);
    expect(list.prefs.filters).toEqual(["a", "cards"]);
  });

  it("keeps a reversed half of a custom date range until the other half fits", async () => {
    const definition: ListDefinition<Row> = { ...base, filters: [{ key: "made", label: "Made", kind: "date-range" }] };
    const { wrapper, list } = await setup({ definition, component: Toolbar, url: "/?f.made=2026-01-01..2026-01-31" });
    const inputs = () => wrapper.findAll<HTMLInputElement>('input[type="date"]');
    await inputs()[0]?.setValue("2026-03-01");
    expect(list.query.filters.made).toEqual(["2026-01-01..2026-01-31"]);
    expect(inputs()[0]?.element.value).toBe("2026-03-01");
    await inputs()[1]?.setValue("2026-03-10");
    expect(list.query.filters.made).toEqual(["2026-03-01..2026-03-10"]);
  });
});

describe("export", () => {
  const untick = (list: List<Row>): void => {
    list.selection.selectAllMatching();
    list.selection.toggle("2");
  };

  it("does not call excluded rows over the limit on a list that cannot page", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { list } = await setup({ options: { exportAdapter: adapterFor(5), exportStore: memoryStore() } });
    untick(list);
    await list.exports?.start();
    expect(list.exports?.run.value).toEqual({ kind: "failed", error: "", final: true });
  });

  it("counts progress without the excluded rows", async () => {
    const fetchPage = async (query: ListQuery): Promise<Row[]> => Promise.resolve(rows.slice((query.page - 1) * 2, query.page * 2));
    const { list } = await setup({ fetchPage });
    const seen: string[] = [];
    watch(
      () => list.exports?.run.value,
      (run) => {
        if (run?.kind === "paging") seen.push(`${String(run.done)} of ${String(run.total)}`);
      },
      { flush: "sync" },
    );
    untick(list);
    await list.exports?.start();
    expect(seen).toEqual(["0 of 4", "1 of 4", "3 of 4", "4 of 4"]);
  });

  it("stops polling a job cut off by the recent-jobs limit", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const adapter = adapterFor(5000);
    const { list } = await setup({ options: { exportAdapter: adapter, exportStore: memoryStore() } });
    for (let n = 0; n < 11; n += 1) await list.exports?.start();
    expect(list.exports?.jobs.value).toHaveLength(10);
    await vi.advanceTimersByTimeAsync(1000);
    expect(adapter.status).toHaveBeenCalledTimes(10);
    expect(adapter.status).not.toHaveBeenCalledWith("job-1");
  });
});
