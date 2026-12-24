import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { computed, defineComponent, h, nextTick, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiListPaging, UiListToolbar, UiListView, useList } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
  name: string;
  when: string;
}

const sample: Row[] = [
  { id: "1", name: "Alpha", when: "2026-12-01" },
  { id: "2", name: "Beta", when: "2026-12-02" },
];

afterEach(cleanup);
let router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
beforeEach(async () => {
  localStorage.clear();
  router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
});

const clean = async (): Promise<unknown[]> => (await axe.run(document.body, axeOptions)).violations;

describe("useList cursor paging", () => {
  it("supports hasMore without total and renders Load more in UiListPaging", async () => {
    const rows = ref<readonly Row[]>(sample);
    const hasMore = ref(true);
    let captured!: ReturnType<typeof useList<Row>>;
    const wrapper = mountAttached(
      defineComponent({
        setup() {
          const list = useList(
            defineList<Row>({
              id: "cursor-items",
              columns: [{ key: "name", label: "Name", pinned: true }],
              rowId: (row) => row.id,
              pageSize: 2,
            }),
            { rows, hasMore },
          );
          captured = list;
          return () => h(UiListPaging, { list });
        },
      }),
      { global: { plugins: [router] } },
    );
    await flushPromises();
    expect(captured.hasTotal).toBe(false);
    expect(captured.canLoadMore.value).toBe(true);
    expect(wrapper.find(".ui-paging__mode").exists()).toBe(false);
    expect(wrapper.text()).toContain("2 rows shown");
    await wrapper.get("[data-load-more]").trigger("click");
    await flushPromises();
    expect(captured.query.page).toBe(2);
    expect(await clean()).toEqual([]);

    hasMore.value = false;
    await nextTick();
    expect(captured.canLoadMore.value).toBe(false);
    expect(wrapper.find("[data-load-more]").exists()).toBe(false);
  });
});

describe("useList cursor paging without total", () => {
  it("does not read rows during setup, and offers no export that would stop at the loaded rows", async () => {
    let captured!: ReturnType<typeof useList<Row>>;
    mountAttached(
      defineComponent({
        setup() {
          const rows = computed<readonly Row[]>(() => sample.filter((row) => row.name.includes(captured.query.q)));
          captured = useList(defineList<Row>({ id: "cursor-lazy", columns: [{ key: "name", label: "Name" }], rowId: (row) => row.id }), {
            rows,
            hasMore: ref(false),
            fetchAll: () => Promise.resolve(sample),
          });
          return () => h("div");
        },
      }),
      { global: { plugins: [router] } },
    );
    await flushPromises();
    expect(captured.total.value).toBe(2);
    expect(captured.exports).toBeUndefined();
  });
});

describe("ListDefinition.searchKey and UiListToolbar searchSubmit", () => {
  it("reads and writes the custom searchKey URL parameter", async () => {
    await router.push("/?find=alpha");
    const rows = ref<readonly Row[]>(sample);
    let captured!: ReturnType<typeof useList<Row>>;
    mountAttached(
      defineComponent({
        setup() {
          const list = useList(
            defineList<Row>({
              id: "custom-search",
              searchKey: "find",
              columns: [{ key: "name", label: "Name", pinned: true }],
              rowId: (row) => row.id,
            }),
            { rows, total: ref(2) },
          );
          captured = list;
          return () => h(UiListToolbar, { list });
        },
      }),
      { global: { plugins: [router] } },
    );
    await flushPromises();
    expect(captured.query.q).toBe("alpha");
    captured.query.q = "beta";
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ find: "beta" });
  });

  it("waits for Enter or submit button when searchSubmit is enabled", async () => {
    const rows = ref<readonly Row[]>(sample);
    let captured!: ReturnType<typeof useList<Row>>;
    const wrapper = mountAttached(
      defineComponent({
        setup() {
          const list = useList(
            defineList<Row>({
              id: "submit-search",
              columns: [{ key: "name", label: "Name", pinned: true }],
              rowId: (row) => row.id,
            }),
            { rows, total: ref(2) },
          );
          captured = list;
          return () => h(UiListToolbar, { list, searchSubmit: true, searchDelay: 0 });
        },
      }),
      { global: { plugins: [router] } },
    );
    await flushPromises();
    const input = wrapper.get<HTMLInputElement>("[data-list-search]");
    await input.setValue("alpha");
    await flushPromises();
    expect(captured.query.q).toBe("");
    await wrapper.get("[data-search-submit]").trigger("click");
    await flushPromises();
    expect(captured.query.q).toBe("alpha");
    expect(await clean()).toEqual([]);
  });
});

describe("UiListView cell slots and reactive column labels", () => {
  it("supports per-column cell-<key> slots in table and keeps default cells intact", async () => {
    await router.push("/?q=Alpha");
    const rows = ref<readonly Row[]>(sample);
    const wrapper = mountAttached(
      defineComponent({
        setup() {
          const list = useList(
            defineList<Row>({
              id: "per-col",
              columns: [
                { key: "name", label: "Name", pinned: true },
                { key: "when", label: "When" },
              ],
              rowId: (row) => row.id,
            }),
            { rows, total: ref(2) },
          );
          return () =>
            h(
              UiListView,
              { list, label: "Rows" },
              {
                "cell-when": ({ row }: { row: Row }) => h("time", { class: "fmt-date" }, `d:${row.when}`),
              },
            );
        },
      }),
      { global: { plugins: [router] } },
    );
    await flushPromises();
    expect(wrapper.findAll("tbody .fmt-date").map((node) => node.text())).toEqual(["d:2026-12-01", "d:2026-12-02"]);
    expect(wrapper.find("tbody mark.ui-list__mark").text()).toBe("Alpha");
    expect(await clean()).toEqual([]);
  });

  it("uses cell and cell-<key> slots inside cards layout (phone cards)", async () => {
    const rows = ref<readonly Row[]>(sample);
    const wrapper = mountAttached(
      defineComponent({
        setup() {
          const list = useList(
            defineList<Row>({
              id: "card-cells",
              columns: [
                { key: "name", label: "Name", pinned: true },
                { key: "when", label: "When" },
              ],
              rowId: (row) => row.id,
            }),
            { rows, total: ref(2) },
          );
          list.prefs.view = "cards";
          return () =>
            h(
              UiListView,
              { list, label: "Rows" },
              {
                cell: ({ row, column }: { row: Row; column: { key: string } }) =>
                  column.key === "name" ? h("a", { class: "row-link", href: `#${row.id}` }, row.name) : row.when,
                "cell-when": ({ row }: { row: Row }) => h("span", { class: "fmt-date" }, `DATE:${row.when}`),
              },
            );
        },
      }),
      { global: { plugins: [router] } },
    );
    await flushPromises();
    expect(wrapper.findAll(".ui-list__card a.row-link")).toHaveLength(2);
    expect(wrapper.findAll(".ui-list__card .fmt-date").map((node) => node.text())).toEqual(["DATE:2026-12-01", "DATE:2026-12-02"]);
    expect(await clean()).toEqual([]);
  });

  it("updates column headers when labelText changes reactively", async () => {
    const locale = ref<"en" | "uk">("en");
    const rows = ref<readonly Row[]>(sample);
    const wrapper = mountAttached(
      defineComponent({
        setup() {
          const list = useList(
            defineList<Row>({
              id: "reactive-labels",
              columns: [{ key: "name", label: "Name", labelText: () => (locale.value === "en" ? "Name" : "Назва"), pinned: true }],
              rowId: (row) => row.id,
            }),
            { rows, total: ref(2) },
          );
          return () => h(UiListView, { list, label: "Rows" });
        },
      }),
      { global: { plugins: [router] } },
    );
    await flushPromises();
    expect(wrapper.get("th").text()).toBe("Name");
    locale.value = "uk";
    await nextTick();
    expect(wrapper.get("th").text()).toBe("Назва");
  });
});
