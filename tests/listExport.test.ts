import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import {
  browserExportJobsStore,
  defineList,
  toTsv,
  UiListExport,
  useList,
  type ExportAdapter,
  type ExportJob,
  type ExportJobsStore,
  type ExportJobStatus,
  type ExportStartRequest,
  type List,
  type ListQuery,
  type UseListOptions,
} from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
  name: string;
}

const definition = defineList<Row>({
  id: "test.export",
  rowId: (row) => row.id,
  pageSize: 2,
  columns: [
    { key: "name", label: "Name", pinned: true },
    { key: "id", label: "Id" },
  ],
});
const all: Row[] = ["A", "B", "C", "D", "E"].map((name, index) => ({ id: String(index + 1), name }));

interface Setup {
  fetchPage?: (query: ListQuery) => Promise<readonly Row[]>;
  options?: UseListOptions<Row>;
  total?: number;
}

async function setup({ fetchPage, options = {}, total = all.length }: Setup) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/?q=a");
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      const source = { rows: ref(all.slice(0, 2)), total: ref(total), error: ref<unknown>(null), ...(fetchPage === undefined ? {} : { fetchPage }) };
      list = useList(definition, source, options);
      return () => h(UiListExport as Component, { list });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list, router };
}

function memoryStore(initial: ExportJob[] = []): ExportJobsStore & { saved: ExportJob[] } {
  const store = {
    saved: initial,
    read: () => store.saved,
    write: (_id: string, jobs: ExportJob[]) => {
      store.saved = jobs;
    },
  };
  return store;
}

/** An adapter whose status answers are queued by the test; every call is recorded. */
function fakeAdapter(count: number, limit?: number) {
  const answers: ExportJobStatus[] = [];
  let last: ExportJobStatus = { state: "queued", done: 0, total: count };
  let started = 0;
  const adapter = {
    estimate: vi.fn(async (_query: ListQuery) => Promise.resolve({ count, limit })),
    start: vi.fn(async (_request: ExportStartRequest) => {
      started += 1;
      return Promise.resolve({ jobId: `job-${String(started)}` });
    }),
    status: vi.fn(async (_jobId: string) => {
      last = answers.shift() ?? last;
      return Promise.resolve(last);
    }),
    cancel: vi.fn(async (_jobId: string) => Promise.resolve()),
  } satisfies ExportAdapter;
  return { adapter, answers };
}

let hidden = false;
function setHidden(value: boolean): void {
  hidden = value;
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  localStorage.clear();
  hidden = false;
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (hidden ? "hidden" : "visible") });
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
  // Only the timers the poller uses are faked: flushPromises keeps its real setImmediate.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.title = "";
});

const dialogText = (wrapper: { find: (s: string) => { text: () => string } }): string => wrapper.find("[data-export-dialog]").text();

describe("inline export (path 1)", () => {
  it("pages through the query frozen at the click, shows progress and downloads every row", async () => {
    const pending: ((rows: Row[]) => void)[] = [];
    const fetchPage = vi.fn(async (_query: ListQuery) => new Promise<Row[]>((resolve) => pending.push(resolve)));
    const { wrapper, list, router } = await setup({ fetchPage });
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => (blobs.push(blob), "blob:x"));
    await wrapper.find("[data-export-csv]").trigger("click");
    await flushPromises();
    expect(fetchPage).toHaveBeenLastCalledWith(expect.objectContaining({ q: "a", page: 1 }));
    // The query changes after the click: the export keeps the frozen one.
    await router.push("/?q=zzz");
    list.query.q = "zzz";
    pending.shift()?.(all.slice(0, 2));
    await flushPromises();
    expect(wrapper.find("[data-export-progress]").attributes("value")).toBe("2");
    expect(dialogText(wrapper)).toContain("2 of 5 rows");
    expect(wrapper.find("[data-export-csv]").attributes("aria-busy")).toBe("true");
    pending.shift()?.(all.slice(2, 4));
    await flushPromises();
    pending.shift()?.(all.slice(4));
    await flushPromises();
    expect(fetchPage.mock.calls.map(([query]) => [query.page, query.q])).toEqual([
      [1, "a"],
      [2, "a"],
      [3, "a"],
    ]);
    const csv = await blobs[0]?.text();
    expect(csv).toContain('"A","1"');
    expect(csv).toContain('"E","5"');
    expect(dialogText(wrapper)).toContain("Downloaded 5 rows.");
    expect(wrapper.find("[data-export-csv]").attributes("aria-busy")).toBe("false");
  });

  it("cancels between pages: no download, and Retry runs it again", async () => {
    const pending: ((rows: Row[]) => void)[] = [];
    const fetchPage = vi.fn(async () => new Promise<Row[]>((resolve) => pending.push(resolve)));
    const { wrapper } = await setup({ fetchPage });
    await wrapper.find("[data-export-csv]").trigger("click");
    await flushPromises();
    await wrapper.find('[data-export-action="cancel"]').trigger("click");
    pending.shift()?.(all.slice(0, 2));
    await flushPromises();
    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(HTMLAnchorElement.prototype.click).not.toHaveBeenCalled();
    expect(dialogText(wrapper)).toContain("Cancelled");
    await wrapper.find('[data-export-action="retry"]').trigger("click");
    await flushPromises();
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it("exports only the ticked rows and stops paging once they are found", async () => {
    const fetchPage = vi.fn(async (query: ListQuery) => Promise.resolve(all.slice((query.page - 1) * 2, query.page * 2)));
    const { adapter } = fakeAdapter(50_000);
    const blobs: Blob[] = [];
    const { wrapper, list } = await setup({ fetchPage, options: { exportAdapter: adapter, exportStore: memoryStore() } });
    URL.createObjectURL = vi.fn((blob: Blob) => (blobs.push(blob), "blob:x"));
    list.selection.toggle("2");
    await wrapper.find("[data-export-csv]").trigger("click");
    await flushPromises();
    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(adapter.start).not.toHaveBeenCalled();
    const csv = (await blobs[0]?.text()) ?? "";
    expect(csv).toContain('"B","2"');
    expect(csv).not.toContain('"A"');
  });

  it("never turns ticked rows into a server job for everything when the list cannot page", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { adapter } = fakeAdapter(50_000);
    const { wrapper, list } = await setup({ options: { exportAdapter: adapter, exportStore: memoryStore() } });
    list.selection.toggle("2");
    await wrapper.find("[data-export-csv]").trigger("click");
    await flushPromises();
    expect(adapter.start).not.toHaveBeenCalled();
    expect(wrapper.find("[data-export-error]").text()).toBe("The export failed.");
    expect(wrapper.find('[data-export-action="retry"]').exists()).toBe(false);
    expect(wrapper.find('[data-export-action="close"]').exists()).toBe(true);
    expect(logged).toHaveBeenCalledWith("[ui] list export failed:", expect.any(Error));
    logged.mockRestore();
  });

  it("reports a failed page with Retry, keeping a technical message off the screen", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const failure = new TypeError("Failed to fetch");
    const { wrapper } = await setup({ fetchPage: async () => Promise.reject(failure) });
    await wrapper.find("[data-export-csv]").trigger("click");
    await flushPromises();
    expect(wrapper.find("[data-export-error]").text()).toBe("The export failed.");
    expect(logged).toHaveBeenCalledWith("[ui] list export failed:", failure);
    logged.mockRestore();
    expect(wrapper.find('[data-export-action="retry"]').exists()).toBe(true);
  });
});

describe("server export (path 2)", () => {
  it("asks to narrow the filters over the server's limit and starts nothing", async () => {
    const { adapter } = fakeAdapter(9000, 5000);
    const { wrapper } = await setup({ options: { exportAdapter: adapter, exportStore: memoryStore() } });
    await wrapper.find("[data-export-csv]").trigger("click");
    await flushPromises();
    expect(dialogText(wrapper)).toContain("9000 rows: over the limit of 5000 rows. Narrow the filters");
    expect(adapter.start).not.toHaveBeenCalled();
  });

  it("starts one job for a double click, polls 1 s, 2 s, 5 s, 10 s and ends on a download link with its expiry", async () => {
    const { adapter, answers } = fakeAdapter(3000);
    const store = memoryStore();
    const { wrapper } = await setup({ options: { exportAdapter: adapter, exportStore: store } });
    await wrapper.find("[data-export-csv]").trigger("click");
    await wrapper.find("[data-export-csv]").trigger("click");
    await flushPromises();
    expect(adapter.start).toHaveBeenCalledTimes(1);
    expect(adapter.start).toHaveBeenCalledWith(
      expect.objectContaining({ query: expect.objectContaining({ q: "a", page: 1 }), columns: ["name", "id"], format: "csv", idempotencyKey: expect.any(String) }),
    );
    expect(dialogText(wrapper)).toContain("Queued");
    expect(store.saved).toHaveLength(1);

    answers.push({ state: "running", done: 1000, total: 3000 }, { state: "running", done: 2000, total: 3000 }, { state: "running", done: 2500, total: 3000 });
    await vi.advanceTimersByTimeAsync(999);
    expect(adapter.status).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(adapter.status).toHaveBeenCalledTimes(1);
    expect(wrapper.find("[data-export-progress]").attributes("value")).toBe("1000");
    expect(dialogText(wrapper)).toContain("Running");
    await vi.advanceTimersByTimeAsync(2000);
    expect(adapter.status).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(5000);
    expect(adapter.status).toHaveBeenCalledTimes(3);

    answers.push({ state: "done", done: 3000, total: 3000, url: "https://files.example/x.csv", expiresAt: "2026-11-27T10:00:00Z" });
    await vi.advanceTimersByTimeAsync(9999);
    expect(adapter.status).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(1);
    expect(adapter.status).toHaveBeenCalledTimes(4);
    expect(wrapper.find("[data-export-download]").attributes("href")).toBe("https://files.example/x.csv");
    expect(dialogText(wrapper)).toContain("Available until");
    // Done: no more polling.
    await vi.advanceTimersByTimeAsync(60_000);
    expect(adapter.status).toHaveBeenCalledTimes(4);
  });

  it("polls only while the tab is visible", async () => {
    const { adapter } = fakeAdapter(3000);
    const { wrapper } = await setup({ options: { exportAdapter: adapter, exportStore: memoryStore() } });
    await wrapper.find("[data-export-csv]").trigger("click");
    await flushPromises();
    setHidden(true);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(adapter.status).not.toHaveBeenCalled();
    setHidden(false);
    await flushPromises();
    expect(adapter.status).toHaveBeenCalledTimes(1);
  });

  it("shows a failure's code and Retry starts a new job under a new key", async () => {
    const { adapter, answers } = fakeAdapter(3000);
    const { wrapper } = await setup({ options: { exportAdapter: adapter, exportStore: memoryStore() } });
    await wrapper.find("[data-export-csv]").trigger("click");
    await flushPromises();
    answers.push({ state: "failed", done: 1200, total: 3000, error: "E_STORAGE_FULL" });
    await vi.advanceTimersByTimeAsync(1000);
    expect(wrapper.find("[data-export-error]").text()).toContain("E_STORAGE_FULL");
    await wrapper.find('[data-export-action="retry"]').trigger("click");
    await flushPromises();
    expect(adapter.start).toHaveBeenCalledTimes(2);
    const keys = adapter.start.mock.calls.map(([request]) => request.idempotencyKey);
    expect(keys[0]).not.toBe(keys[1]);
  });

  it("cancels a running job through the adapter", async () => {
    const { adapter } = fakeAdapter(3000);
    const store = memoryStore();
    const { wrapper } = await setup({ options: { exportAdapter: adapter, exportStore: store } });
    await wrapper.find("[data-export-csv]").trigger("click");
    await flushPromises();
    await wrapper.find('[data-export-action="cancel"]').trigger("click");
    await flushPromises();
    expect(adapter.cancel).toHaveBeenCalledWith("job-1");
    expect(store.saved[0]?.status.state).toBe("cancelled");
    expect(dialogText(wrapper)).toContain("Cancelled");
  });

  it("recovers jobs after a reload, keeps polling the active one, and deletes from the Exports menu", async () => {
    const query = { page: 1, q: "", sort: null, filters: {} };
    const saved: ExportJob[] = [
      { jobId: "old-run", createdAt: "2026-11-26T08:00:00Z", query, columns: ["name"], status: { state: "running", done: 10, total: 3000 } },
      { jobId: "old-done", createdAt: "2026-11-26T07:00:00Z", query, columns: ["name"], status: { state: "done", done: 5, total: 5, url: "https://files.example/d.csv" } },
    ];
    localStorage.setItem("ui.list.exports.v1.test.export", JSON.stringify(saved));
    const { adapter, answers } = fakeAdapter(3000);
    const { wrapper } = await setup({ options: { exportAdapter: adapter, exportStore: browserExportJobsStore() } });
    const jobs = wrapper.findAll("[data-export-job]");
    expect(jobs.map((job) => job.attributes("data-state"))).toEqual(["running", "done"]);
    expect(wrapper.find("[data-job-download]").attributes("href")).toBe("https://files.example/d.csv");
    answers.push({ state: "done", done: 3000, total: 3000, url: "https://files.example/r.csv" });
    await vi.advanceTimersByTimeAsync(1000);
    expect(adapter.status).toHaveBeenCalledWith("old-run");
    expect(wrapper.findAll("[data-export-job]")[0]?.attributes("data-state")).toBe("done");
    await wrapper.findAll("[data-job-delete]")[1]?.trigger("click");
    await flushPromises();
    expect(wrapper.findAll("[data-export-job]")).toHaveLength(1);
    expect(adapter.cancel).not.toHaveBeenCalled();
    const stored: unknown = JSON.parse(localStorage.getItem("ui.list.exports.v1.test.export") ?? "[]");
    expect(stored).toEqual([expect.objectContaining({ jobId: "old-run" })]);
    // axe schedules with setTimeout: it needs the real timers.
    vi.useRealTimers();
    const results = await axe.run(wrapper.element as HTMLElement, axeOptions);
    expect(results.violations).toEqual([]);
  });

  it("deleting a running job cancels it first", async () => {
    const query = { page: 1, q: "", sort: null, filters: {} };
    const store = memoryStore([{ jobId: "r", createdAt: "2026-11-26T08:00:00Z", query, columns: ["name"], status: { state: "queued", done: 0, total: 9 } }]);
    const { adapter } = fakeAdapter(3000);
    const { wrapper } = await setup({ options: { exportAdapter: adapter, exportStore: store } });
    await wrapper.find("[data-job-delete]").trigger("click");
    await flushPromises();
    expect(adapter.cancel).toHaveBeenCalledWith("r");
    expect(store.saved).toEqual([]);
    expect(wrapper.find("[data-exports-menu]").exists()).toBe(false);
  });

  it("deleting a running job removes it and stops polling it even when cancel rejects", async () => {
    const query = { page: 1, q: "", sort: null, filters: {} };
    const store = memoryStore([{ jobId: "r", createdAt: "2026-11-26T08:00:00Z", query, columns: ["name"], status: { state: "running", done: 1, total: 9 } }]);
    const { adapter } = fakeAdapter(3000);
    adapter.cancel.mockRejectedValue(new Error("offline"));
    const { wrapper } = await setup({ options: { exportAdapter: adapter, exportStore: store } });
    await wrapper.find("[data-job-delete]").trigger("click");
    await flushPromises();
    expect(adapter.cancel).toHaveBeenCalledWith("r");
    expect(store.saved).toEqual([]);
    expect(wrapper.find("[data-exports-menu]").exists()).toBe(false);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(adapter.status).not.toHaveBeenCalled();
  });

  it("puts (n) in the title and announces a job that finished in a hidden tab", async () => {
    document.title = "Orders";
    const { adapter, answers } = fakeAdapter(3000);
    const { wrapper } = await setup({ options: { exportAdapter: adapter, exportStore: memoryStore() } });
    await wrapper.find("[data-export-csv]").trigger("click");
    await flushPromises();
    answers.push({ state: "done", done: 3000, total: 3000, url: "https://files.example/x.csv" });
    // The poll comes due while visible, the answer lands after the user switched away.
    let release!: () => void;
    adapter.status.mockImplementationOnce(async () => {
      await new Promise<void>((resolve) => (release = resolve));
      return { state: "done", done: 3000, total: 3000, url: "https://files.example/x.csv" };
    });
    await vi.advanceTimersByTimeAsync(1000);
    setHidden(true);
    release();
    await flushPromises();
    expect(document.title).toBe("(1) Orders");
    expect(wrapper.find("[data-export-live]").text()).toBe("Export ready");
    setHidden(false);
    await flushPromises();
    expect(document.title).toBe("Orders");
  });
});

describe("the dialog", () => {
  it("takes focus, passes axe, and Escape closes it back to the button", async () => {
    const { adapter } = fakeAdapter(3000);
    const { wrapper } = await setup({ options: { exportAdapter: adapter, exportStore: memoryStore() } });
    const trigger = wrapper.find("[data-export-csv]");
    await trigger.trigger("click");
    await flushPromises();
    const dialog = wrapper.find("[data-export-dialog]");
    expect(document.activeElement).toBe(dialog.element);
    expect(trigger.attributes("aria-expanded")).toBe("true");
    // axe schedules with setTimeout: it needs the real timers.
    vi.useRealTimers();
    const results = await axe.run(wrapper.element as HTMLElement, axeOptions);
    expect(results.violations).toEqual([]);
    await dialog.trigger("keydown", { key: "Escape" });
    expect(wrapper.find("[data-export-dialog]").exists()).toBe(false);
    expect(document.activeElement).toBe(trigger.element);
    // The server job keeps running in the Exports menu.
    expect(wrapper.find('[data-export-job][data-state="queued"]').exists()).toBe(true);
  });

  it("Close returns focus to the button", async () => {
    const { wrapper } = await setup({ fetchPage: async () => Promise.resolve(all) });
    await wrapper.find("[data-export-csv]").trigger("click");
    await flushPromises();
    await wrapper.find('[data-export-action="close"]').trigger("click");
    expect(wrapper.find("[data-export-dialog]").exists()).toBe(false);
    expect(document.activeElement).toBe(wrapper.find("[data-export-csv]").element);
  });
});

describe("Copy rows", () => {
  it("copies the shown rows as tab-separated text and says so", async () => {
    const written: string[] = [];
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText: async (value: string) => (written.push(value), Promise.resolve()) } });
    const { wrapper, list } = await setup({ fetchPage: async () => Promise.resolve(all) });
    await wrapper.find("[data-copy-rows]").trigger("click");
    await flushPromises();
    expect(written[0]).toBe("Name\tId\nA\t1\nB\t2\n");
    expect(wrapper.find("[data-export-live]").text()).toBe("Rows copied");
    list.selection.toggle("2");
    await wrapper.find("[data-copy-rows]").trigger("click");
    await flushPromises();
    expect(written[1]).toBe("Name\tId\nB\t2\n");
  });

  it("toTsv flattens tabs and newlines in cells", () => {
    expect(toTsv([{ key: "name", label: "Name" }], [{ name: "a\tb\nc" }])).toBe("Name\na b c\n");
  });
});

describe("a failed poll", () => {
  it("keeps the job active and polls again after the next delay", async () => {
    const query = { page: 1, q: "", sort: null, filters: {} };
    const store = memoryStore([{ jobId: "r", createdAt: "2026-11-26T08:00:00Z", query, columns: ["name"], status: { state: "running", done: 1, total: 9 } }]);
    const { adapter } = fakeAdapter(3000);
    adapter.status.mockRejectedValueOnce(new Error("offline"));
    const { wrapper } = await setup({ options: { exportAdapter: adapter, exportStore: store } });
    await vi.advanceTimersByTimeAsync(1000);
    expect(adapter.status).toHaveBeenCalledTimes(1);
    expect(wrapper.find("[data-export-job]").attributes("data-state")).toBe("running");
    await vi.advanceTimersByTimeAsync(1999);
    expect(adapter.status).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(adapter.status).toHaveBeenCalledTimes(2);
  });
});
