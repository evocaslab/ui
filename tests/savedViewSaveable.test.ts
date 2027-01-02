import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, isDateRangeToken, UiFiltersPanel, UiSavedViewsMenu, useList, viewQuery, type List } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
}

const definition = defineList<Row>({
  id: "test.saveable",
  rowId: (row) => row.id,
  columns: [{ key: "id", label: "Id", pinned: true, sortable: true }],
  defaultSort: { key: "id", direction: "asc" },
  filters: [
    { key: "status", label: "Status", kind: "select", options: [{ value: "open", label: "Open" }] },
    { key: "mine", label: "Mine", kind: "text", saveable: false },
    { key: "created", label: "Created", kind: "date-range", presets: ["last-7d", "last-14d"] },
  ],
});

async function setup(component: Component, url: string, def = definition) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(url);
  localStorage.clear();
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(def, { rows: ref([]), total: ref(0), error: ref<unknown>(null) });
      return () => h(component, { list });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  return { wrapper, list };
}

afterEach(cleanup);

describe("saveable filters", () => {
  it("leaves a saveable: false filter out of a stored view and keeps its current value on apply", async () => {
    const { list } = await setup(UiSavedViewsMenu, "/?f.status=open&f.mine=me");
    list.views.save("V", list.query);
    expect(list.views.views.value[0]?.query.filters).toEqual({ status: ["open"] });
    list.setFilter("mine", ["you"]);
    list.setFilter("status", []);
    list.applyView("V");
    expect(list.query.filters).toEqual({ status: ["open"], mine: ["you"] });
  });

  it("ignores a saveable: false filter found in a stored view", async () => {
    const { list } = await setup(UiSavedViewsMenu, "/");
    list.views.views.value = [{ name: "Old", query: { q: "", sort: null, filters: { mine: ["x"], status: ["open"] } } }];
    list.applyView("Old");
    expect(list.query.filters).toEqual({ status: ["open"] });
  });

  it("leaves the sort out when savedView.sort is false", async () => {
    const noSort = defineList<Row>({ ...definition, id: "test.nosort", savedView: { sort: false } });
    const { list } = await setup(UiSavedViewsMenu, "/?sort=-id", noSort);
    list.views.save("V", list.query);
    expect(list.views.views.value[0]?.query.sort).toEqual({ key: "id", direction: "asc" });
    list.applyView("V");
    expect(list.query.sort).toEqual({ key: "id", direction: "desc" });
  });
});

describe("viewQuery", () => {
  const query = { page: 3, q: "a", sort: { key: "id", direction: "desc" as const }, filters: { status: ["open"], mine: ["me"] } };

  it("is the saved part as a string map without page", () => {
    expect(viewQuery(definition, query)).toEqual({ q: "a", sort: "-id", "f.status": "open" });
  });

  it("fails with a message over 4 KB", () => {
    expect(() => viewQuery(definition, { ...query, q: "x".repeat(5000) })).toThrow(/at most 4096 bytes/);
  });

  it("fails with a message over 40 keys", () => {
    const many = defineList<Row>({
      ...definition,
      filters: Array.from({ length: 41 }, (_, i) => ({ key: `k${i}`, label: `K${i}`, kind: "text" as const })),
    });
    const filters = Object.fromEntries(Array.from({ length: 41 }, (_, i) => [`k${i}`, ["v"]]));
    expect(() => viewQuery(many, { ...query, filters })).toThrow(/at most 40 keys/);
  });

  it("shows the error in the menu instead of saving", async () => {
    const { wrapper, list } = await setup(UiSavedViewsMenu, "/");
    list.query.q = "x".repeat(5000);
    await wrapper.find("[data-save-open]").trigger("click");
    await wrapper.find("form input").setValue("Big");
    await wrapper.find("form").trigger("submit");
    expect(wrapper.find("[role=alert]").text()).toMatch(/4096/);
    expect(list.views.views.value).toEqual([]);
  });
});

describe("date presets", () => {
  it("offers only the filter's presets and says a range includes today", async () => {
    const { wrapper } = await setup(UiFiltersPanel, "/");
    const options = wrapper.findAll("select option").map((option) => option.attributes("value"));
    expect(options).toEqual(["", "last-7d", "last-14d", "custom"]);
    expect(wrapper.findAll("[data-testid=date-hint]")).toHaveLength(1);
  });

  it("still rejects a token outside the closed set", () => {
    expect(isDateRangeToken("last-14d")).toBe(true);
    expect(isDateRangeToken("next-week")).toBe(false);
  });
});

describe("saved view tokens in words", () => {
  it("shows Last 7 days for last-7d, and passes axe", async () => {
    const { wrapper, list } = await setup(UiSavedViewsMenu, "/?f.created=last-7d");
    list.views.save("Recent", list.query);
    await flushPromises();
    expect(wrapper.find("[data-view-tokens]").text()).toBe("Created: Last 7 days");
    const results = await axe.run(wrapper.element as HTMLElement, axeOptions);
    expect(results.violations).toEqual([]);
  });
});
