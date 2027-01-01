// List toolbar share link, reset to default (with the app's first-visit view and the remembered prefs), the empty /
// error / loading states that name their cause, and auto-refresh in useList. Synthetic data only.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, effectScope, h, ref, type Component, type Ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiListState, UiListToolbar, UiListView, useList, useListRefresh, UserFacingError, useSavedViews, type List, type UseListOptions } from "../src";
import { axeOptions, cleanup, mountAttached, setProps } from "./helpers";

interface Row {
  id: string;
}

const definition = defineList<Row>({
  id: "test.share",
  rowId: (row) => row.id,
  columns: [
    { key: "id", label: "Id", pinned: true, sortable: true },
    { key: "kind", label: "Kind" },
    { key: "note", label: "Note" },
  ],
  filters: [
    {
      key: "status",
      label: "Status",
      kind: "select",
      options: [
        { value: "open", label: "Open" },
        { value: "done", label: "Done" },
      ],
    },
  ],
});

const Toolbar: Component = UiListToolbar;
const View: Component = UiListView;

describe("UiListState focus", () => {
  it("moves the focus from Try again to the skeleton, then to the rows", async () => {
    const w = mountAttached(UiListState, { props: { status: "error" }, slots: { default: "<p>rows</p>" } });
    w.find<HTMLElement>("button").element.focus();
    await setProps(w, { status: "loading" });
    await flushPromises();
    expect(document.activeElement?.getAttribute("aria-busy")).toBe("true");
    await setProps(w, { status: "ready" });
    await flushPromises();
    expect(document.activeElement?.textContent).toContain("rows");
  });
});

interface SetupOptions {
  def?: typeof definition;
  rows?: Ref<readonly Row[]>;
  error?: Ref<unknown>;
  loading?: Ref<boolean>;
  options?: UseListOptions<Row>;
  component?: Component;
  props?: Record<string, unknown>;
  keepStorage?: boolean;
}

async function setup(url = "/", own: SetupOptions = {}) {
  if (own.keepStorage !== true) localStorage.clear();
  // A wide screen: min-width queries match, the phone (max-width) one does not.
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: !query.includes("max-width"), addEventListener: () => undefined, removeEventListener: () => undefined }));
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(url);
  let list!: List<Row>;
  const rows = own.rows ?? ref<readonly Row[]>([]);
  const Host = defineComponent({
    setup() {
      list = useList(
        own.def ?? definition,
        { rows, total: ref(rows.value.length), error: own.error ?? ref<unknown>(null), ...(own.loading === undefined ? {} : { loading: own.loading }) },
        own.options ?? {},
      );
      return () => h(own.component ?? Toolbar, { list, label: "Rows", ...own.props });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list, router };
}

function stubClipboard(result: "ok" | "fail" = "ok"): string[] {
  const written: string[] = [];
  vi.stubGlobal("navigator", {
    ...navigator,
    clipboard: {
      writeText: (text: string) => {
        if (result === "fail") return Promise.reject(new Error("denied"));
        written.push(text);
        return Promise.resolve();
      },
    },
  });
  return written;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  cleanup();
});

describe("share link", () => {
  it("copies the URL of the exact view and says so", async () => {
    const written = stubClipboard();
    const { wrapper, list } = await setup("/?q=abc");
    list.setFilter("status", ["open"]);
    await flushPromises();
    const button = wrapper.get("[data-copy-link]");
    expect(button.attributes("type")).toBe("button");
    (button.element as HTMLButtonElement).focus();
    expect(document.activeElement).toBe(button.element);
    await button.trigger("click");
    await flushPromises();
    const url = new URL(written[0] ?? "");
    expect(url.searchParams.get("q")).toBe("abc");
    expect(url.searchParams.get("f.status")).toBe("open");
    expect(url.searchParams.has("sv")).toBe(false);
    expect(wrapper.get("[data-copy-status]").text()).toBe("Link copied");
    expect(wrapper.get("[data-list-live]").text()).toBe("Link copied");
    expect((await axe.run(wrapper.element.parentElement ?? document.body, axeOptions)).violations).toEqual([]);
  });

  it("names the saved view the list is on, and not once it moved off it", async () => {
    const written = stubClipboard();
    const { list } = await setup("/");
    list.setFilter("status", ["done"]);
    list.views.save("Finished", list.query);
    await flushPromises();
    expect(new URL(list.shareUrl()).searchParams.get("sv")).toBe("Finished");
    list.query.q = "x";
    await flushPromises();
    expect(new URL(list.shareUrl()).searchParams.has("sv")).toBe(false);
    expect(written).toEqual([]);
  });

  it("tells when the browser refuses to copy", async () => {
    // jsdom has no execCommand either, so the textarea fallback fails too.
    stubClipboard("fail");
    const { wrapper } = await setup("/");
    await wrapper.get("[data-copy-link]").trigger("click");
    await flushPromises();
    expect(wrapper.get("[data-copy-status]").text()).toContain("could not be copied");
  });

  it("can be switched off", async () => {
    const { wrapper } = await setup("/", { props: { share: false } });
    expect(wrapper.find("[data-copy-link]").exists()).toBe(false);
  });

  it("opens with the view's name shown, makes a local view of that name active, and drops the name on a change", async () => {
    localStorage.clear();
    const views = useSavedViews(definition.id);
    views.save("Open ones", { page: 1, q: "", sort: null, filters: { status: ["open"] } }, { view: "cards", hidden: [], order: [] });
    const { wrapper, list } = await setup("/?f.status=open&sv=Open%20ones", { keepStorage: true });
    expect(wrapper.get("[data-shared-view]").text()).toBe("View: Open ones");
    expect(list.activeView.value).toBe("Open ones");
    expect(list.prefs.view).toBe("cards");
    expect(wrapper.find("[data-modified]").exists()).toBe(false);
    list.setFilter("status", ["done"]);
    await flushPromises();
    expect(wrapper.find("[data-shared-view]").exists()).toBe(false);
  });

  it("shows a name this browser does not know, and keeps the default view from replacing the link's query", async () => {
    localStorage.clear();
    const views = useSavedViews(definition.id);
    views.save("Mine", { page: 1, q: "", sort: null, filters: { status: ["done"] } });
    views.setDefault("Mine");
    const { wrapper, list } = await setup("/?sv=Theirs", { keepStorage: true });
    expect(wrapper.get("[data-shared-view]").text()).toBe("View: Theirs");
    expect(list.activeView.value).toBeNull();
    expect(list.query.filters.status).toBeUndefined();
  });
});

describe("reset to default", () => {
  const withPreset = defineList<Row>({ ...definition, id: "test.share.preset", defaultQuery: { filters: { status: ["open"] } } });

  it("applies the app's first-visit view without list keys in the URL only", async () => {
    expect((await setup("/", { def: withPreset })).list.query.filters.status).toEqual(["open"]);
    expect((await setup("/?q=a", { def: withPreset })).list.query.filters.status).toBeUndefined();
  });

  it("returns to the first-visit view and forgets the remembered layout", async () => {
    const key = `ui.list.prefs.v1.${withPreset.id}`;
    const { wrapper, list } = await setup("/?f.status=done", { def: withPreset });
    expect(wrapper.find("[data-reset-default]").exists()).toBe(true);
    list.prefs.density = "compact";
    list.prefs.hidden = ["kind"];
    await flushPromises();
    expect(localStorage.getItem(key)).not.toBeNull();
    const button = wrapper.get("[data-reset-default]");
    (button.element as HTMLButtonElement).focus();
    expect(document.activeElement).toBe(button.element);
    await button.trigger("click");
    await flushPromises();
    expect(list.query.filters.status).toEqual(["open"]);
    expect(list.prefs.density).toBe("comfortable");
    expect(list.prefs.hidden).toEqual([]);
    expect(localStorage.getItem(key)).toBeNull();
    expect(wrapper.find("[data-reset-default]").exists()).toBe(false);
  });

  it("is offered when only the layout moved off the default", async () => {
    const { wrapper, list } = await setup("/");
    expect(wrapper.find("[data-reset-default]").exists()).toBe(false);
    list.prefs.view = "cards";
    await flushPromises();
    expect(wrapper.find("[data-reset-default]").exists()).toBe(true);
    expect((await axe.run(wrapper.element.parentElement ?? document.body, axeOptions)).violations).toEqual([]);
  });
});

describe("empty, loading and error states", () => {
  it("names the error's cause and retries through list.refresh", async () => {
    const refresh = vi.fn(() => Promise.resolve());
    const retried = vi.fn();
    const { wrapper } = await setup("/", {
      error: ref<unknown>(new UserFacingError("Server said 503", { message: "HTTP 503 at /api/tasks" })),
      options: { refresh },
      component: View,
      props: { onRetry: retried },
    });
    const alert = wrapper.get("[role=alert]");
    expect(alert.text()).toContain("The list could not be loaded: Server said 503");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    await alert.get("button").trigger("click");
    await flushPromises();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(retried).toHaveBeenCalledTimes(1);
  });

  it("offers the page's add action on an empty list and clear filters when filters emptied it", async () => {
    const added = vi.fn();
    const { wrapper, list } = await setup("/", { component: View, props: { addLabel: "Add a task", onAdd: added } });
    const add = wrapper.get("[data-list-add]");
    expect(add.text()).toBe("Add a task");
    (add.element as HTMLButtonElement).focus();
    expect(document.activeElement).toBe(add.element);
    await add.trigger("click");
    expect(added).toHaveBeenCalledTimes(1);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    list.setFilter("status", ["open"]);
    await flushPromises();
    expect(wrapper.find("[data-list-add]").exists()).toBe(false);
    expect(wrapper.text()).toContain("Status: Open");
    expect(wrapper.text()).toContain("Clear all filters");
  });

  it("draws the loading skeleton with the visible columns", async () => {
    const { wrapper, list } = await setup("/", { loading: ref(true), component: View });
    expect(wrapper.findAll(".ui-list__skeleton-row")[0]?.findAll(".ui-list__bone")).toHaveLength(3);
    list.prefs.hidden = ["kind"];
    await flushPromises();
    expect(wrapper.findAll(".ui-list__skeleton-row")[0]?.findAll(".ui-list__bone")).toHaveLength(2);
  });

  it("shows the generic message for a technical error and logs it instead", () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const failure = new TypeError("Failed to fetch");
    const state = mountAttached(UiListState, { props: { status: "error", error: failure } });
    expect(state.text()).toContain("The list could not be loaded.");
    expect(state.text()).not.toContain("Failed to fetch");
    expect(logged).toHaveBeenCalledWith("[ui] list could not be loaded:", failure);
    logged.mockRestore();
  });

  it("shows a string cause as given", () => {
    const state = mountAttached(UiListState, { props: { status: "error", error: "The server is being updated." } });
    expect(state.text()).toContain("The list could not be loaded: The server is being updated.");
  });

  it("keeps the generic message when the error has no text", () => {
    const state = mountAttached(UiListState, { props: { status: "error", error: { code: 1 } } });
    expect(state.text()).toContain("The list could not be loaded.");
  });
});

describe("auto-refresh", () => {
  function run(every: number, refresh: () => unknown, rows = true) {
    const scope = effectScope();
    const loading = ref(false);
    const state = scope.run(() => useListRefresh({ refresh, every, loading, hasRows: () => rows }));
    if (state === undefined) throw new Error("no scope");
    return { scope, state, loading };
  }

  it("refreshes every interval, and stops when the scope ends", async () => {
    vi.useFakeTimers();
    const refresh = vi.fn();
    const { scope, state } = run(60, refresh);
    vi.advanceTimersByTime(60_000);
    await flushPromises();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(state.updatedAt.value).not.toBeNull();
    scope.stop();
    vi.advanceTimersByTime(180_000);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("skips a tick while a row is edited, marks the rows stale and catches up after the edit", async () => {
    vi.useFakeTimers();
    const refresh = vi.fn();
    const { scope, state } = run(60, refresh);
    state.editing.value = true;
    vi.advanceTimersByTime(60_000);
    expect(refresh).not.toHaveBeenCalled();
    expect(state.stale.value).toBe(true);
    state.editing.value = false;
    await flushPromises();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(state.stale.value).toBe(false);
    scope.stop();
  });

  it("skips a tick while the tab is hidden and refreshes once it is shown", async () => {
    vi.useFakeTimers();
    const refresh = vi.fn();
    const { scope, state } = run(60, refresh);
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    vi.advanceTimersByTime(60_000);
    expect(refresh).not.toHaveBeenCalled();
    expect(state.stale.value).toBe(true);
    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await flushPromises();
    expect(refresh).toHaveBeenCalledTimes(1);
    scope.stop();
  });

  it("is refreshing while a refresh runs with rows on screen, never stacks two, and marks a failure stale", async () => {
    let finish: (() => void) | undefined;
    const refresh = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const { scope, state } = run(0, refresh);
    const first = state.refresh();
    void state.refresh();
    expect(state.refreshing.value).toBe(true);
    expect(refresh).toHaveBeenCalledTimes(1);
    finish?.();
    await first;
    expect(state.refreshing.value).toBe(false);
    refresh.mockImplementationOnce(() => Promise.reject(new Error("down")));
    await state.refresh();
    expect(state.stale.value).toBe(true);
    scope.stop();
  });

  it("shows refreshing and the stale marker with a refresh button in the toolbar", async () => {
    const refresh = vi.fn();
    const loading = ref(false);
    const { wrapper, list } = await setup("/", { rows: ref([{ id: "1" }]), loading, options: { refresh, autoRefresh: 0 } });
    expect(wrapper.find("[data-refresh-state]").exists()).toBe(false);
    loading.value = true;
    await flushPromises();
    expect(wrapper.get("[data-refreshing]").text()).toBe("Refreshing…");
    expect(wrapper.get("[data-list-live]").text()).toBe("Refreshing…");
    loading.value = false;
    list.stale.value = true;
    await flushPromises();
    expect(wrapper.get("[data-stale]").text()).toBe("May be out of date");
    expect((await axe.run(wrapper.element.parentElement ?? document.body, axeOptions)).violations).toEqual([]);
    await wrapper.get("[data-stale-refresh]").trigger("click");
    await flushPromises();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(list.stale.value).toBe(false);
  });

  it("shows the paused message with a Retry button, announces it and passes axe", async () => {
    const refresh = vi.fn();
    const { wrapper, list } = await setup("/", { rows: ref([{ id: "1" }]), options: { refresh, autoRefresh: 0 } });
    list.stale.value = true;
    list.paused.value = true;
    await flushPromises();
    expect(wrapper.get("[data-paused]").text()).toBe("Paused: refresh failed");
    expect(wrapper.find("[data-stale]").exists()).toBe(false);
    expect(wrapper.get("[data-list-live]").text()).toBe("Paused: refresh failed");
    expect(wrapper.get("[data-stale-refresh]").text()).toBe("Try again");
    expect((await axe.run(wrapper.element.parentElement ?? document.body, axeOptions)).violations).toEqual([]);
    await wrapper.get("[data-stale-refresh]").trigger("click");
    await flushPromises();
    expect(list.paused.value).toBe(false);
  });
});

describe("deleting the active view", () => {
  it("drops it as the active view and from the share link", async () => {
    const { list } = await setup();
    list.views.save("Gone", list.query);
    await flushPromises();
    expect(list.activeView.value).toBe("Gone");
    list.views.remove("Gone");
    await flushPromises();
    expect(list.activeView.value).toBeNull();
    expect(new URL(list.shareUrl()).searchParams.has("sv")).toBe(false);
  });
});
