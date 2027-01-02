// `serverList`: one set of cases for a source that pages by offset and one that pages by cursor, then what differs.
import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import { createMemoryHistory, createRouter, type Router } from "vue-router";

import { defineRecord, serverList, type List, type ListRequest, type ServerListSource } from "../src";
import { cleanup, mountAttached } from "./helpers";

interface Item {
  id: string;
  name: string;
  status: string;
  due: string;
}

type Asked = ListRequest & { offset?: number; cursor?: string | null };

/** A server with both ways of paging. `hold` keeps answers back until `release`; `fail` refuses the next ones. */
function createServer() {
  const items: Item[] = Array.from({ length: 7 }, (_, at) => ({ id: String(at + 1), name: `Item ${String(at + 1)}`, status: at % 2 === 0 ? "open" : "done", due: `2026-03-0${String(at + 1)}` }));
  const server = {
    items,
    asked: [] as Asked[],
    signals: [] as AbortSignal[],
    fail: null as Error | null,
    hold: false,
    release: [] as (() => void)[],
  };
  async function answer(request: Asked, signal: AbortSignal): Promise<Item[]> {
    server.asked.push(request);
    server.signals.push(signal);
    const { fail } = server;
    if (server.hold) await new Promise<void>((resolve) => server.release.push(resolve));
    if (fail !== null) throw fail;
    const { filters, ranges, q, sort } = request;
    const found = items.filter(
      (item) =>
        item.name.toLowerCase().includes(q.toLowerCase()) &&
        (filters.status?.includes(item.status) ?? true) &&
        (ranges.due === undefined || (item.due >= (ranges.due.from ?? "") && item.due <= (ranges.due.to ?? "9999"))),
    );
    return sort[0]?.direction === "desc" ? found.reverse() : found;
  }
  return { server, answer };
}

const record = defineRecord({
  id: "test.server",
  rowId: (row: Item) => row.id,
  title: "name",
  pageSize: 3,
  fields: {
    name: {
      label: "Name",
      sort: true,
      edit: {
        kind: "text",
        save: (row, value) => {
          row.name = value;
          return Promise.resolve();
        },
      },
    },
    status: { label: "Status", options: [{ value: "open", label: "Open" }, { value: "done", label: "Done" }], filter: "multi" },
    due: { label: "Due", kind: "date", filter: "date-range" },
  },
});

/** What the server counted itself; any numbers will do. */
const counts = { facets: { status: { open: 4, done: 3 } }, quickCounts: { late: 2 } };

type Answer = ReturnType<typeof createServer>["answer"];
const sources: Record<"offset" | "cursor", (answer: Answer) => ServerListSource<Item>> = {
  offset: (answer) => ({
    fetch: async (request, { signal }) => {
      const found = await answer(request, signal);
      return { ...counts, rows: found.slice(request.offset, request.offset + request.limit), total: found.length };
    },
  }),
  cursor: (answer) => ({
    paging: "cursor",
    fetch: async (request, { signal }) => {
      const found = await answer(request, signal);
      const from = Number(request.cursor ?? "0");
      const end = from + request.limit;
      return { ...counts, rows: found.slice(from, end), next: end < found.length ? String(end) : null };
    },
  }),
};

async function open(kind: "offset" | "cursor", path = "/") {
  const { server, answer } = createServer();
  const router: Router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(path);
  const made: List<Item>[] = [];
  const wrapper = mountAttached(
    defineComponent({
      setup() {
        made.push(serverList(record, sources[kind](answer)));
        return () => null;
      },
    }),
    { global: { plugins: [router] } },
  );
  const [list] = made;
  if (list === undefined) throw new Error("no list");
  return { server, list, wrapper, ids: () => list.rows.value.map(({ id }) => id).join(" ") };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe.each(["offset", "cursor"] as const)("serverList with a source by %s", (kind) => {
  it("asks once for the first page and shows its rows", async () => {
    const { server, list, ids } = await open(kind);
    expect(list.status.value).toBe("loading");
    await flushPromises();
    expect(ids()).toBe("1 2 3");
    expect(list.status.value).toBe("ready");
    expect(server.asked).toHaveLength(1);
    expect(server.asked[0]).toMatchObject({ q: "", filters: {}, exclude: {}, ranges: {}, sort: [], limit: 3 });
  });

  it("shows the counts the server answers with", async () => {
    const { list } = await open(kind);
    await flushPromises();
    expect(list.facets.value).toEqual(counts.facets);
    expect(list.quickCounts.value).toEqual(counts.quickCounts);
  });

  it("asks for what the address says", async () => {
    const { server, ids } = await open(kind, "/?q=item&f.status=done&sort=-name");
    await flushPromises();
    expect(ids()).toBe("6 4 2");
    expect(server.asked).toHaveLength(1);
    expect(server.asked[0]).toMatchObject({ q: "item", filters: { status: ["done"] }, sort: [{ key: "name", direction: "desc" }] });
  });

  it("sends a date range as days", async () => {
    const { server, list, ids } = await open(kind);
    list.setFilter("due", ["2026-03-02..2026-03-03"]);
    await flushPromises();
    expect(server.asked.at(-1)).toMatchObject({ filters: {}, ranges: { due: { from: "2026-03-02", to: "2026-03-03" } } });
    expect(ids()).toBe("2 3");
  });

  it("aborts the request before, and drops its late answer", async () => {
    const { server, list, ids } = await open(kind);
    await flushPromises();
    server.hold = true;
    list.setFilter("status", ["open"]);
    await flushPromises();
    list.setFilter("status", ["done"]);
    await flushPromises();
    expect(server.signals.slice(1).map(({ aborted }) => aborted)).toEqual([true, false]);
    expect(ids()).toBe("1 2 3");
    server.release[1]?.();
    await flushPromises();
    server.release[0]?.();
    await flushPromises();
    expect(ids()).toBe("2 4 6");
    expect(list.refreshing.value).toBe(false);
  });

  it("shows the error of a failed load, and refresh loads again", async () => {
    const { server, list, ids } = await open(kind);
    await flushPromises();
    server.fail = new Error("down");
    list.setFilter("status", ["open"]);
    await flushPromises();
    expect(list.status.value).toBe("error");
    expect(ids()).toBe("");
    server.fail = null;
    await list.refresh?.();
    expect(list.status.value).toBe("ready");
    expect(ids()).toBe("1 3 5");
  });

  it("keeps the rows after a failed refresh and marks the list stale", async () => {
    const { server, list, ids } = await open(kind);
    await flushPromises();
    server.fail = new Error("down");
    await list.refresh?.();
    expect(ids()).toBe("1 2 3");
    expect(list.status.value).toBe("ready");
    expect(list.stale.value).toBe(true);
  });

  it("loads again after an edit in place and after its Undo", async () => {
    const { server, list } = await open(kind);
    await flushPromises();
    const [row] = list.rows.value;
    const column = list.definition.columns.find(({ key }) => key === "name");
    if (row === undefined || column === undefined) throw new Error("no cell");
    await list.saveCell(row, column, "New name");
    expect(server.asked).toHaveLength(2);
    expect(list.notice.value?.kind).toBe("done");
    await list.notice.value?.undo?.();
    expect(server.asked).toHaveLength(3);
    expect(list.rows.value[0]?.name).toBe("Item 1");
  });

  it("aborts what runs when the page goes, and asks for nothing after", async () => {
    const { server, list, wrapper } = await open(kind);
    wrapper.unmount();
    expect(server.signals[0]?.aborted).toBe(true);
    await list.refresh?.();
    expect(server.asked).toHaveLength(1);
  });

  it("keeps the rows when Load more fails, and loads them all on the next try", async () => {
    const { server, list, ids } = await open(kind);
    list.prefs.paging = "more";
    await flushPromises();
    server.fail = new Error("down");
    list.loadMore();
    await flushPromises();
    expect(ids()).toBe("1 2 3");
    expect(list.status.value).toBe("ready");
    expect(list.stale.value).toBe(true);
    server.fail = null;
    await list.refresh?.();
    expect(ids()).toBe("1 2 3 4 5 6");
    expect(list.stale.value).toBe(false);
  });

  it("asks anew for every row when Load more takes over a refresh", async () => {
    const { server, list } = await open(kind);
    list.prefs.paging = "more";
    await flushPromises();
    server.hold = true;
    const refreshed = list.refresh?.();
    const first = server.items[0];
    if (first !== undefined) server.items[0] = { ...first, name: "Item changed" };
    list.loadMore();
    await flushPromises();
    server.hold = false;
    for (const release of server.release) release();
    await refreshed;
    expect(list.rows.value.map(({ name }) => name)).toEqual(["Item changed", "Item 2", "Item 3", "Item 4", "Item 5", "Item 6"]);
  });

  it("a refresh during a refresh asks again, so it sees the change it was called for", async () => {
    const { server, list } = await open(kind);
    await flushPromises();
    const asked = server.asked.length;
    server.hold = true;
    const before = list.refresh?.();
    const after = list.refresh?.();
    expect(server.asked).toHaveLength(asked + 2);
    expect(server.signals.at(-2)?.aborted).toBe(true);
    for (const release of server.release) release();
    await Promise.all([before, after]);
    expect(list.stale.value).toBe(false);
  });
});

describe("serverList, pages", () => {
  it("by offset: a page replaces the one before, with the total", async () => {
    const { server, list, ids } = await open("offset");
    await flushPromises();
    expect(list.total.value).toBe(7);
    list.query.page = 3;
    await flushPromises();
    expect(server.asked.at(-1)).toMatchObject({ offset: 6, limit: 3 });
    expect(ids()).toBe("7");
  });

  it("by offset: an export asks for every page of the query and leaves the rows shown alone", async () => {
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    const { server, list, ids } = await open("offset", "/?f.status=open");
    await flushPromises();
    await list.exports?.start();
    expect(list.exports?.run.value).toEqual({ kind: "downloaded", rows: 4 });
    expect(server.asked.slice(1).map(({ offset, limit, filters }) => ({ offset, limit, filters }))).toEqual([
      { offset: 0, limit: 3, filters: { status: ["open"] } },
      { offset: 3, limit: 3, filters: { status: ["open"] } },
    ]);
    expect(ids()).toBe("1 3 5");
  });

  it("by cursor: Load more asks only for the next page and puts it under the rows", async () => {
    const { server, list, ids } = await open("cursor");
    await flushPromises();
    expect(list.canLoadMore.value).toBe(true);
    list.loadMore();
    await flushPromises();
    expect(ids()).toBe("1 2 3 4 5 6");
    expect(server.asked.map(({ cursor }) => cursor)).toEqual([null, "3"]);
    list.loadMore();
    await flushPromises();
    expect(ids()).toBe("1 2 3 4 5 6 7");
    expect(list.canLoadMore.value).toBe(false);
  });

  it("by cursor: a refresh loads the same pages again, and a row that comes twice is shown once", async () => {
    const { server, list, ids } = await open("cursor", "/?page=2");
    await flushPromises();
    expect(ids()).toBe("1 2 3 4 5 6");
    const first = server.items[0];
    if (first !== undefined) server.items.splice(3, 0, first);
    await list.refresh?.();
    expect(server.asked.map(({ cursor }) => cursor)).toEqual([null, "3", null, "3"]);
    expect(ids()).toBe("1 2 3 4 5");
  });

  it("a refresh that a newer load took over ends with that load", async () => {
    const { server, list, ids } = await open("offset");
    await flushPromises();
    server.hold = true;
    const isDone = vi.fn();
    const refreshed = list.refresh?.().then(isDone);
    list.setFilter("status", ["done"]);
    await flushPromises();
    server.release[0]?.();
    await flushPromises();
    expect(isDone).not.toHaveBeenCalled();
    server.release[1]?.();
    await refreshed;
    expect(ids()).toBe("2 4 6");
  });
});
