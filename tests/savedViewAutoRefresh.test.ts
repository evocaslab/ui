import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, reactive, ref, type Ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiRefreshButton, useList, type List } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

interface Row {
  id: string;
}

const definition = defineList<Row>({
  id: "test.autorefresh",
  rowId: (row) => row.id,
  columns: [{ key: "id", label: "Id", pinned: true, sortable: true }],
  defaultSort: { key: "id", direction: "asc" },
});

async function setup(refresh: () => unknown = () => undefined) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  localStorage.clear();
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) }, { refresh });
      return () => h("div");
    },
  });
  mountAttached(Host, { global: { plugins: [router] } });
  return list;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the auto-refresh interval is a field of a saved view", () => {
  it("saves the interval, applies it with the view, and marks the view changed when it moves", async () => {
    const list = await setup();
    list.autoRefresh.value = 60;
    list.views.save("Calm", list.query);
    expect(list.views.layout("Calm")?.autoRefresh).toBe(60);
    expect(list.modified.value).toBe(false);
    list.autoRefresh.value = 600;
    expect(list.changes.value).toEqual(["refresh"]);
    expect(list.modified.value).toBe(true);
    list.applyView("Calm");
    expect(list.autoRefresh.value).toBe(60);
    expect(list.modified.value).toBe(false);
    list.autoRefresh.value = 0;
    list.revertActiveView();
    expect(list.autoRefresh.value).toBe(60);
    list.autoRefresh.value = 3600;
    list.updateActiveView();
    expect(list.views.layout("Calm")?.autoRefresh).toBe(3600);
    expect(list.modified.value).toBe(false);
  });

  it("keeps the user's interval when a view saved before this change is applied, and does not call it changed", async () => {
    const list = await setup();
    list.views.views.value = [{ name: "Old", query: { q: "", sort: null, filters: {} }, layout: { view: "table", hidden: [], order: [] } }];
    list.autoRefresh.value = 600;
    list.applyView("Old");
    expect(list.autoRefresh.value).toBe(600);
    expect(list.changes.value).toEqual([]);
    list.autoRefresh.value = 60;
    expect(list.changes.value).toEqual([]);
  });

  it("ignores an interval the kit does not offer", async () => {
    const list = await setup();
    list.views.views.value = [{ name: "Odd", query: { q: "", sort: null, filters: {} }, layout: { view: "table", hidden: [], order: [], autoRefresh: 7 } }];
    list.autoRefresh.value = 60;
    list.applyView("Odd");
    expect(list.autoRefresh.value).toBe(60);
  });

  it("uses a ref the app passes as the interval", async () => {
    const mine: Ref<number> = ref(600);
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
    await router.push("/");
    let list!: List<Row>;
    mountAttached(
      defineComponent({
        setup() {
          list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) }, { refresh: () => undefined, autoRefresh: mine });
          return () => h("div");
        },
      }),
      { global: { plugins: [router] } },
    );
    expect(list.autoRefresh).toBe(mine);
  });
});

describe("polling of a list", () => {
  it("pauses while the tab is hidden, refreshes once on return and skips a tick while a request runs", async () => {
    vi.useFakeTimers();
    let release: () => void = () => undefined;
    const refresh = vi.fn(() => new Promise<void>((resolve) => (release = resolve)));
    const list = await setup(refresh);
    list.autoRefresh.value = 60;
    await nextTick();
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    vi.advanceTimersByTime(180_000);
    expect(refresh).not.toHaveBeenCalled();
    expect(list.stale.value).toBe(true);
    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(120_000);
    expect(refresh).toHaveBeenCalledTimes(1);
    release();
    await flushPromises();
    vi.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalledTimes(2);
  });
});

describe("paused auto-refresh", () => {
  it("stops polling after three failures in a row and resumes when a manual refresh works", async () => {
    vi.useFakeTimers();
    let fail = true;
    const refresh = vi.fn(() => (fail ? Promise.reject(new Error("down")) : Promise.resolve()));
    const list = await setup(refresh);
    list.autoRefresh.value = 60;
    await nextTick();
    for (let n = 0; n < 3; n += 1) {
      vi.advanceTimersByTime(60_000);
      await flushPromises();
    }
    expect(refresh).toHaveBeenCalledTimes(3);
    expect(list.paused.value).toBe(true);
    vi.advanceTimersByTime(180_000);
    await flushPromises();
    expect(refresh).toHaveBeenCalledTimes(3);
    fail = false;
    await list.refresh?.();
    expect(list.paused.value).toBe(false);
    expect(list.stale.value).toBe(false);
    vi.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalledTimes(5);
  });
});

describe("UiRefreshButton as a v-model", () => {
  interface Shown {
    modelValue?: number;
    updatedAt?: string;
  }
  // A host with reactive props, so a test can change them like a parent does.
  function mount(initial: Shown) {
    const state = reactive<Shown>({ ...initial });
    const seen: number[] = [];
    const refreshed = vi.fn();
    const wrapper = mountAttached(
      defineComponent({
        render: () => h(UiRefreshButton, { storageKey: "vm", ...state, onRefresh: refreshed, "onUpdate:modelValue": (value: number) => seen.push(value) }),
      }),
      { global: { plugins: [vuetify()] } },
    );
    return { wrapper, state, seen, refreshed };
  }

  it("shows the value, emits the choice, and neither polls nor stores it", async () => {
    vi.useFakeTimers();
    const { wrapper, state, seen, refreshed } = mount({ modelValue: 600 });
    expect((wrapper.get("select").element as HTMLSelectElement).value).toBe("600");
    await wrapper.get("select").setValue("60");
    expect(seen).toEqual([60]);
    expect(localStorage.getItem("ui.refresh.vm.v1")).toBeNull();
    state.modelValue = 60;
    await nextTick();
    vi.advanceTimersByTime(120_000);
    expect(refreshed).not.toHaveBeenCalled();
  });

  it("names every interval in words and passes axe", async () => {
    const { wrapper } = mount({ modelValue: 0 });
    const names = wrapper.findAll("option").map((option) => option.text());
    expect(names).toEqual(["Off", "Every minute", "Every 10 minutes", "Every hour"]);
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("announces 'Updated HH:MM' politely after a click, and not after another update", async () => {
    const { wrapper, state } = mount({ modelValue: 0, updatedAt: "2026-12-05T10:00:00Z" });
    const live = wrapper.get("[data-testid=refresh-live]");
    expect(live.attributes("role")).toBe("status");
    expect(live.text()).toBe("");
    await wrapper.get("button").trigger("click");
    state.updatedAt = "2026-12-05T10:05:00Z";
    await nextTick();
    expect(live.text()).toMatch(/^Updated \d{1,2}:\d{2}/);
    const first = live.text();
    state.updatedAt = "2026-12-05T10:10:00Z";
    await nextTick();
    expect(live.text()).toBe(first);
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("keeps working without v-model: the select is reachable and changes the choice", async () => {
    const { wrapper } = mount({});
    const select = wrapper.get("select");
    (select.element as HTMLSelectElement).focus();
    expect(document.activeElement).toBe(select.element);
    await select.setValue("600");
    expect(localStorage.getItem("ui.refresh.vm.v1")).toBe("600");
  });
});
