import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, droppedFilters, emptyQuery, UiListToolbar, useList, useSavedViews, type List } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
}

const definition = defineList<Row>({
  id: "test.dropped",
  rowId: (row) => row.id,
  columns: [{ key: "id", label: "Id", pinned: true }],
  filters: [
    { key: "status", label: "Status", kind: "select", options: [{ value: "open", label: "Open" }] },
    { key: "owner", label: "Owner", kind: "text" },
  ],
  renames: { assignee: "owner" },
});

const Toolbar: Component = UiListToolbar;

function query(filters: Record<string, string[]>) {
  return { ...emptyQuery(definition), filters };
}

async function setup(filters: Record<string, string[]>, url = "/", makeDefault = false) {
  localStorage.clear();
  const views = useSavedViews(definition.id);
  views.save("Old", query(filters));
  if (makeDefault) views.setDefault("Old");
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(url);
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) });
      return () => h(Toolbar, { list });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list };
}

afterEach(cleanup);

describe("droppedFilters", () => {
  it("reports unknown keys and options, not valid or renamed ones", () => {
    const lost = droppedFilters(definition, query({ status: ["open", "gone"], team: ["a"], assignee: ["bo"] }));
    expect(lost).toEqual([
      { key: "status", values: ["gone"] },
      { key: "team", values: ["a"] },
    ]);
  });
});

describe("dropped notice", () => {
  it("applies the rest of a view and counts what was left out", async () => {
    const { list, wrapper } = await setup({ status: ["open", "gone"], team: ["a"] });
    list.applyView("Old");
    await flushPromises();
    expect(list.query.filters).toEqual({ status: ["open"] });
    expect(list.dropped.value).toEqual({ view: "Old", count: 2 });
    expect(wrapper.find("[data-dropped]").text()).toContain("2");
  });

  it("maps a renamed key without a notice", async () => {
    const { list } = await setup({ assignee: ["bo"] });
    list.applyView("Old");
    expect(list.query.filters).toEqual({ owner: ["bo"] });
    expect(list.dropped.value).toBeNull();
  });

  it("reports on the default view applied at setup", async () => {
    const { list } = await setup({ team: ["a"], status: ["open"] }, "/", true);
    expect(list.dropped.value).toEqual({ view: "Old", count: 1 });
  });

  it("closes the notice of another user's view without writing it, and offers no update", async () => {
    const { list, wrapper } = await setup({ status: ["open"] });
    list.views.views.value = [{ name: "Theirs", owner: "Ann", query: { q: "", sort: null, filters: { team: ["a"] } } }];
    list.applyView("Theirs");
    await flushPromises();
    expect(list.dropped.value).toEqual({ view: "Theirs", count: 1 });
    expect(wrapper.find("[data-dropped-update]").exists()).toBe(false);
    list.updateDroppedView();
    expect(list.views.query("Theirs")?.filters).toEqual({ team: ["a"] });
    expect(list.dropped.value).toBeNull();
  });

  it("changes the stored view only on Update view", async () => {
    const { list, wrapper } = await setup({ status: ["open"], team: ["a"] });
    list.applyView("Old");
    await flushPromises();
    expect(list.views.query("Old")?.filters).toEqual({ status: ["open"], team: ["a"] });
    await wrapper.find("[data-dropped-update]").trigger("click");
    expect(list.views.query("Old")?.filters).toEqual({ status: ["open"] });
    expect(list.dropped.value).toBeNull();
  });

  it("dismisses without touching the view and passes axe", async () => {
    const { list, wrapper } = await setup({ team: ["a"] });
    list.applyView("Old");
    await flushPromises();
    const results = await axe.run(wrapper.element as HTMLElement, axeOptions);
    expect(results.violations).toEqual([]);
    await wrapper.find("[data-dropped-dismiss]").trigger("click");
    expect(wrapper.find("[data-dropped]").exists()).toBe(false);
    expect(list.views.query("Old")?.filters).toEqual({ team: ["a"] });
  });
});
