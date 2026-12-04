// A saved view carries the auto-refresh interval (`ListPrefs.autoRefresh`, `SavedLayout.autoRefresh`), and
// `UiRefreshButton` can hand its choice to the parent (`v-model:seconds`).
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, reactive, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiRefreshButton, useList, type List } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

interface Doc {
  id: string;
}

const definition = defineList<Doc>({
  id: "test.view-refresh",
  rowId: (row) => row.id,
  columns: [{ key: "id", label: "Id", pinned: true }],
});

const mount = (component: object, props: Record<string, unknown>) => mountAttached(component, { props, global: { plugins: [vuetify()] } });

/** A parent that owns the button's props and records what it emits. */
function host(initial: { storageKey: string; seconds?: number; updatedAt?: string }) {
  const state = reactive<{ storageKey: string; seconds?: number; updatedAt?: string; paused?: boolean }>({ ...initial });
  const emitted = { seconds: [] as number[], refresh: 0 };
  const Host = defineComponent({
    render: () =>
      h(UiRefreshButton, {
        ...state,
        "onUpdate:seconds": (value: number) => emitted.seconds.push(value),
        onRefresh: () => (emitted.refresh += 1),
      }),
  });
  return { wrapper: mountAttached(Host, { global: { plugins: [vuetify()] } }), state, emitted };
}

async function setup(options: { autoRefresh?: number; refresh?: () => unknown } = {}) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  let list!: List<Doc>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([{ id: "1" }]), total: ref(1), error: ref<unknown>(null) }, { refresh: () => undefined, ...options });
      return () => null;
    },
  });
  mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return list;
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
});

describe("saved view and auto-refresh interval", () => {
  it("keeps the interval in the view, applies it and shows a later change as a layout change", async () => {
    const list = await setup();
    list.setAutoRefresh(60);
    list.views.save("Watch", list.query);
    expect(list.views.layout("Watch")).toMatchObject({ autoRefresh: 60 });

    list.setAutoRefresh(600);
    await flushPromises();
    expect(list.changes.value).toEqual(["layout"]);
    list.applyView("Watch");
    await flushPromises();
    expect(list.autoRefresh.value).toBe(60);
    expect(list.modified.value).toBe(false);
  });

  it("leaves the current interval alone for a view saved before it was kept, and compares without it", async () => {
    localStorage.setItem(
      "ui.list.views.v1.test.view-refresh",
      JSON.stringify([{ name: "Old", query: { q: "", sort: null, filters: {} }, layout: { view: "table", hidden: [], order: [] } }]),
    );
    const list = await setup();
    list.setAutoRefresh(600);
    list.applyView("Old");
    await flushPromises();
    expect(list.autoRefresh.value).toBe(600);
    expect(list.modified.value).toBe(false);
  });

  it("ignores garbage from a store or a caller", async () => {
    localStorage.setItem("ui.list.prefs.v1.test.view-refresh", JSON.stringify({ autoRefresh: "soon" }));
    const list = await setup();
    expect(list.autoRefresh.value).toBeNull();
    list.setAutoRefresh(Number.NaN);
    list.setAutoRefresh(-5);
    expect(list.autoRefresh.value).toBeNull();
    list.setAutoRefresh(0);
    expect(list.autoRefresh.value).toBe(0);
    list.setAutoRefresh(null);
    expect(list.autoRefresh.value).toBeNull();
  });

  it("runs on the user's interval when set, else on the app's option", async () => {
    vi.useFakeTimers();
    const refresh = vi.fn();
    const list = await setup({ autoRefresh: 60, refresh });
    vi.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalledTimes(1);
    list.setAutoRefresh(0);
    await nextTick();
    vi.advanceTimersByTime(120_000);
    expect(refresh).toHaveBeenCalledTimes(1);
    list.setAutoRefresh(600);
    await nextTick();
    vi.advanceTimersByTime(600_000);
    expect(refresh).toHaveBeenCalledTimes(2);
  });
});

describe("UiRefreshButton v-model:seconds, words and paused state", () => {
  it("is controlled by the parent: no storage, no timer, the choice is emitted", async () => {
    vi.useFakeTimers();
    const { wrapper, state, emitted } = host({ storageKey: "ctl", seconds: 60 });
    expect(wrapper.get("select").element.value).toBe("60");
    await wrapper.get("select").setValue("600");
    expect(emitted.seconds).toEqual([600]);
    expect(localStorage.getItem("ui.refresh.ctl.v1")).toBeNull();
    vi.advanceTimersByTime(3_600_000);
    expect(emitted.refresh).toBe(0);
    state.seconds = 600;
    await nextTick();
    expect(wrapper.get("select").element.value).toBe("600");
    vi.useRealTimers();
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("spells every interval in words", () => {
    const wrapper = mount(UiRefreshButton, { storageKey: "words" });
    const names = wrapper.findAll("option").map((option) => option.text());
    expect(names).toEqual(["Off", "Every minute", "Every 10 minutes", "Every hour"]);
    expect(names.some((name) => /\d\s*(s|sec|min|h)\b/.test(name))).toBe(false);
  });

  it("announces the update once per refresh, not as the text ages, and shows paused with a retry", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse("2026-11-02T12:00:00Z"));
    const { wrapper, state, emitted } = host({ storageKey: "live", updatedAt: "2026-11-02T11:59:00Z" });
    const status = wrapper.get("[role=status]");
    expect(status.text()).toBe("Updated 1 minute ago");
    vi.advanceTimersByTime(300_000);
    await nextTick();
    expect(wrapper.get("[data-testid=refresh-updated]").text()).toBe("Updated 6 minutes ago");
    expect(status.text()).toBe("Updated 1 minute ago");
    state.updatedAt = "2026-11-02T12:05:00Z";
    await nextTick();
    expect(status.text()).toBe("Updated now");
    expect(wrapper.find("[data-testid=refresh-paused]").exists()).toBe(false);
    state.paused = true;
    await nextTick();
    await wrapper.get("[data-testid=refresh-paused] button").trigger("click");
    expect(emitted.refresh).toBe(1);
    vi.useRealTimers();
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });
});
