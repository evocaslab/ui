// Test list (B-261204-ui-saved-view-auto-refresh), one test per line:
// 1. saving a view keeps the interval; applying a view sets it
// 2. changing the interval marks the active view changed, and reverting puts it back
// 3. a view saved before the interval was kept leaves the user's interval alone and is not "changed" by it
// 4. without `refresh` the list keeps no interval in a view
// 5. UiRefreshButton v-model shows and sets the interval, runs no timer and stores nothing
// 6. UiRefreshButton error: paused state with a retry, timer stopped, axe clean
// 7. the updated text is a <time> with a machine value and the full date as title
// 8. hidden tab and busy/editing skips are covered in utilities.test.ts and listShareResetStates.test.ts
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiRefreshButton, useList, type List } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

interface Row {
  id: string;
}
const definition = defineList<Row>({ id: "test.viewrefresh", rowId: (row) => row.id, columns: [{ key: "id", label: "Id", pinned: true }] });

async function setup(withRefresh = true): Promise<List<Row>> {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  localStorage.clear();
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref<readonly Row[]>([]), total: ref(0), error: ref(null) }, withRefresh ? { refresh: () => undefined } : {});
      return () => null;
    },
  });
  mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return list;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("auto-refresh as part of a saved view", () => {
  it("saving a view keeps the interval; applying a view sets it", async () => {
    const list = await setup();
    list.autoRefresh.value = 60;
    list.views.save("fast", list.query);
    expect(list.views.layout("fast")?.refresh).toBe(60);
    list.autoRefresh.value = 0;
    list.applyView("fast");
    expect(list.autoRefresh.value).toBe(60);
  });

  it("changing the interval marks the active view changed, and reverting puts it back", async () => {
    const list = await setup();
    list.autoRefresh.value = 600;
    list.views.save("calm", list.query);
    expect(list.modified.value).toBe(false);
    list.autoRefresh.value = 60;
    expect(list.modified.value).toBe(true);
    expect(list.changes.value).toContain("layout");
    list.revertActiveView();
    expect(list.autoRefresh.value).toBe(600);
    expect(list.modified.value).toBe(false);
  });

  it("a view saved before the interval was kept leaves the user's interval alone and is not changed by it", async () => {
    const list = await setup();
    list.views.views.value = [{ name: "old", query: { q: "", sort: null, filters: {} }, layout: { view: "table", hidden: [], order: [] } }];
    list.autoRefresh.value = 600;
    list.applyView("old");
    expect(list.autoRefresh.value).toBe(600);
    list.autoRefresh.value = 3600;
    expect(list.modified.value).toBe(false);
  });

  it("an interval the library does not offer in a stored view is ignored", async () => {
    const list = await setup();
    list.views.views.value = [{ name: "odd", query: { q: "", sort: null, filters: {} }, layout: { view: "table", hidden: [], order: [], refresh: 7 } }];
    list.autoRefresh.value = 60;
    list.applyView("odd");
    expect(list.autoRefresh.value).toBe(60);
  });

  it("without a refresh function the view keeps no interval", async () => {
    const list = await setup(false);
    list.views.save("plain", list.query);
    expect(list.views.layout("plain")?.refresh).toBeUndefined();
  });
});

describe("UiRefreshButton as a controlled control and its paused state", () => {
  it("v-model shows and sets the interval, runs no timer and stores nothing", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const wrapper = mountAttached(UiRefreshButton, { props: { storageKey: "vm", modelValue: 600 }, global: { plugins: [vuetify()] } });
    const select = wrapper.get("select");
    expect((select.element as HTMLSelectElement).value).toBe("600");
    await select.setValue("60");
    expect(wrapper.emitted("update:modelValue")).toEqual([[60]]);
    expect(localStorage.getItem("ui.refresh.vm.v1")).toBeNull();
    vi.advanceTimersByTime(3_600_000);
    expect(wrapper.emitted("refresh")).toBeUndefined();
    expect((await axe.run(wrapper.element.parentElement ?? document.body, axeOptions)).violations).toEqual([]);
  });

  it("an error pauses its timer and shows a retry that refreshes", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    localStorage.setItem("ui.refresh.err.v1", "60");
    const wrapper = mountAttached(UiRefreshButton, { props: { storageKey: "err", error: true }, global: { plugins: [vuetify()] } });
    expect(wrapper.get("[data-testid=refresh-paused]").attributes("role")).toBe("status");
    expect(wrapper.get("[data-testid=refresh-paused]").text()).toContain("Auto-refresh paused after an error");
    vi.advanceTimersByTime(180_000);
    expect(wrapper.emitted("refresh")).toBeUndefined();
    await wrapper.get("[data-testid=refresh-retry]").trigger("click");
    expect(wrapper.emitted("refresh")).toHaveLength(1);
    expect((await axe.run(wrapper.element.parentElement ?? document.body, axeOptions)).violations).toEqual([]);
    const healthy = mountAttached(UiRefreshButton, { props: { storageKey: "err", error: false }, global: { plugins: [vuetify()] } });
    expect(healthy.find("[data-testid=refresh-paused]").exists()).toBe(false);
  });

  it("no paused state while auto-refresh is off", () => {
    const wrapper = mountAttached(UiRefreshButton, { props: { storageKey: "off", error: true }, global: { plugins: [vuetify()] } });
    expect(wrapper.find("[data-testid=refresh-paused]").exists()).toBe(false);
  });

  it("the updated text is a time element with a machine value and the full date as its title", () => {
    const wrapper = mountAttached(UiRefreshButton, { props: { storageKey: "t", updatedAt: "2026-11-02T11:55:00Z" }, global: { plugins: [vuetify()] } });
    const time = wrapper.get("time[data-testid=refresh-updated]");
    expect(time.attributes("datetime")).toBe("2026-11-02T11:55:00.000Z");
    expect(time.attributes("title")).not.toBe("");
    expect(time.attributes("aria-live")).toBeUndefined();
  });
});
