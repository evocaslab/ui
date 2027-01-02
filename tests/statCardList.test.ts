// UiStatCard with a list (`useListWidget`, as a UiListWidget takes it): the figure is the total of the query, and the
// card links to the full page with the same filter, whose total is that figure.
import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { computed, defineComponent, h, ref, shallowRef } from "vue";
import { createMemoryHistory, createRouter, type Router } from "vue-router";

import { applyListQuery, defineList, UiStatCard, useClientList, useListWidget, type List, type ListQuery, type ListWidget, type ListWidgetQuery, type UseListWidgetOptions } from "../src";
import { cleanup, mountAttached, runAxe, settleAxe } from "./helpers";

interface Item {
  id: string;
  title: string;
  owner: string;
  status: string;
}

const items: Item[] = Array.from({ length: 30 }, (_, at) => ({ id: String(at), title: `Item ${String(at)}`, owner: at % 2 === 0 ? "Ann" : "Ben", status: at % 3 === 0 ? "open" : "done" }));

const definition = defineList<Item>({
  id: "test.count",
  rowId: (row) => row.id,
  columns: [
    { key: "title", label: "Title", sortable: true, pinned: true },
    { key: "owner", label: "Owner", sortable: true },
    { key: "status", label: "Status" },
  ],
  filters: [{ key: "status", label: "Status", kind: "multi", options: [{ value: "open", label: "Open" }, { value: "done", label: "Done" }] }],
});

let router: Router;
beforeEach(async () => {
  localStorage.clear();
  router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }, { path: "/items", component: { render: () => null } }] });
  await router.push("/");
});
afterEach(async () => {
  await settleAxe();
  cleanup();
});

type Source = UseListWidgetOptions<Item>["source"];
const local: Source = (query) => {
  const found = computed(() => applyListQuery(items, definition, query.value));
  return { rows: computed(() => found.value.rows), total: computed(() => found.value.total) };
};

function show(options: Partial<UseListWidgetOptions<Item>> = {}, props: Record<string, unknown> = {}) {
  let list!: ListWidget;
  const Host = defineComponent({
    setup() {
      list = useListWidget(definition, { source: local, top: 0, ...options });
      return () => h(UiStatCard, { label: "Waiting", list, to: "/items", ...props });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  return { wrapper, list, figure: () => wrapper.get(".ui-stat__value").text() };
}

/** The full page at an address, from the same definition. */
async function openPage(href: string): Promise<List<Item>> {
  await router.push(href);
  let page!: List<Item>;
  mountAttached(defineComponent({ setup() { page = useClientList(definition, items); return () => null; } }), { global: { plugins: [router] } });
  await flushPromises();
  return page;
}

describe("the figure of a card with a list", () => {
  it.each<[string, ListWidgetQuery, number]>([
    ["a filter", { filters: { status: ["open"] } }, 10],
    ["an excluded value", { exclude: { status: ["open"] } }, 20],
    ["a search", { q: "item 1" }, 11],
  ])("is the total of the list it links to: %s", async (_, query, expected) => {
    const { wrapper, figure } = show({ query });
    const shown = figure();
    const page = await openPage(wrapper.get("a.ui-stat").attributes("href") ?? "");
    expect(shown).toBe(String(expected));
    expect(String(page.total.value)).toBe(shown);
  });

  it("is one link named by label, figure and filters, and asks for the count alone", async () => {
    const asked: ListQuery[] = [];
    const { wrapper } = show({
      query: { filters: { status: ["open"] } },
      source: (query) => {
        asked.push(query.value);
        return { rows: shallowRef([]), total: ref(10) };
      },
    });
    expect(asked[0]?.size).toBe(0);
    const card = wrapper.get("a.ui-stat");
    expect(card.attributes("href")).toBe("/items?f.status=open");
    expect(card.text()).toContain("Waiting");
    expect(card.text()).toContain("10");
    expect(card.get("[data-stat-filters]").text()).toBe("Filtered by Status: Open");
    expect(card.find("button").exists()).toBe(false);
    expect((await runAxe(wrapper.element as HTMLElement)).violations).toEqual([]);
    await card.trigger("click", { button: 0 });
    await flushPromises();
    expect(router.currentRoute.value.fullPath).toBe("/items?f.status=open");
  });

  it("follows a change of the query, in the figure and the link", async () => {
    const status = ref("open");
    const { wrapper, figure } = show({ query: () => ({ filters: { status: [status.value] } }) });
    expect(figure()).toBe("10");
    status.value = "done";
    await flushPromises();
    expect(figure()).toBe("20");
    expect(wrapper.get("a.ui-stat").attributes("href")).toBe("/items?f.status=done");
  });

  it("without `to` is a plain group", () => {
    const { wrapper, figure } = show({}, { to: undefined });
    expect(figure()).toBe("30");
    expect(wrapper.find("a").exists()).toBe(false);
    expect(wrapper.get(".ui-stat").attributes("role")).toBe("group");
  });
});

describe("states of a card with a list", () => {
  function server() {
    const source = { rows: shallowRef<readonly Item[]>([]), total: ref(0), loading: ref(true), error: ref<unknown>(null) };
    return {
      source,
      async answer(total: number): Promise<void> {
        source.total.value = total;
        source.error.value = null;
        source.loading.value = false;
        await flushPromises();
      },
      async fail(): Promise<void> {
        source.error.value = "No answer.";
        source.loading.value = false;
        await flushPromises();
      },
    };
  }

  it("shows a placeholder while loading, then the figure", async () => {
    const api = server();
    const { wrapper, figure } = show({ source: api.source });
    expect(wrapper.find(".ui-stat__skeleton").exists()).toBe(true);
    expect(wrapper.get(".ui-stat").attributes("aria-busy")).toBe("true");
    await api.answer(12);
    expect(figure()).toBe("12");
    expect(wrapper.get(".ui-stat").attributes("aria-busy")).toBeUndefined();
  });

  it("a failed load is an alert with Retry and the link beside it; the focus stays on the card", async () => {
    const api = server();
    let loads = 0;
    const { wrapper, figure } = show({ source: api.source, refresh: () => void (loads += 1, (api.source.loading.value = true)) });
    await api.fail();
    expect(wrapper.get("[role=alert]").text()).toContain("No answer.");
    expect(wrapper.find("a.ui-stat").exists()).toBe(false);
    // Without a filter or sort the link writes the sort, so the page does not open on the user's default view.
    expect(wrapper.get(".ui-stat__all").attributes("href")).toBe("/items?sort=");
    expect((await runAxe(wrapper.element as HTMLElement)).violations).toEqual([]);
    const retry = wrapper.get("button");
    (retry.element as HTMLElement).focus();
    await retry.trigger("click");
    await flushPromises();
    expect(loads).toBe(1);
    expect(document.activeElement).toBe(wrapper.get("a.ui-stat").element);
    await api.answer(7);
    expect(figure()).toBe("7");
  });

  it("after a failed refresh keeps the figure and says when it is from", async () => {
    const api = server();
    const { wrapper, list, figure } = show({ source: api.source, refresh: () => Promise.reject(new Error("offline")) });
    await api.answer(12);
    await list.refresh();
    await flushPromises();
    expect(figure()).toBe("12");
    expect(wrapper.get(".ui-stat__outdated").text()).toMatch(/^Not updated since/u);
    expect(wrapper.find("button").exists()).toBe(true);
    expect(wrapper.find(".ui-stat__all").exists()).toBe(true);
  });
});
