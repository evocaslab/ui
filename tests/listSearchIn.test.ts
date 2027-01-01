// The search box waits for a pause before it writes the query, and "Search in" limits it to one field. Synthetic data.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { activeFilters, defineList, queryFromUrl, queryToUrl, sameFilters, savedPart, UiListToolbar, useList, type List } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
  name: string;
  email: string;
}

const definition = defineList<Row>({
  id: "test.searchin",
  rowId: (row) => row.id,
  searchIn: [
    { key: "name", label: "Name" },
    { key: "email", label: "Email" },
  ],
  columns: [
    { key: "name", label: "Name", pinned: true },
    { key: "email", label: "Email" },
  ],
});
const { searchIn: _unused, ...withoutSearchIn } = definition;
const plain = defineList<Row>({ ...withoutSearchIn, id: "test.searchin.none" });

const Toolbar: Component = UiListToolbar;

async function setup(url = "/", props: Record<string, unknown> = {}, def = definition) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(url);
  localStorage.clear();
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(def, { rows: ref([]), total: ref(0), error: ref<unknown>(null) });
      return () => h(Toolbar, { list, ...props });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list, router };
}

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe("search in a field", () => {
  it("reads and writes qin, dropping an unknown field", () => {
    const query = queryFromUrl(definition, { q: "ann", qin: "email" });
    expect(query.qIn).toBe("email");
    expect(queryToUrl(definition, query)).toEqual({ q: "ann", qin: "email" });
    expect(queryFromUrl(definition, { q: "ann", qin: "password" }).qIn).toBeUndefined();
    expect(queryFromUrl(plain, { qin: "email" }).qIn).toBeUndefined();
  });

  it("is part of a saved view, of the filter identity and of the search chip", () => {
    const query = queryFromUrl(definition, { q: "ann", qin: "email" });
    expect(savedPart(definition, query).qIn).toBe("email");
    expect(sameFilters(query, { ...query, qIn: undefined })).toBe(false);
    expect(activeFilters(definition, query)[0]).toMatchObject({ key: "q", label: "Search (Email)", text: "ann" });
  });

  it("comes back when a saved view is applied", async () => {
    const { list } = await setup("/?q=ann&qin=email");
    list.views.save("mine", list.query);
    list.query.qIn = undefined;
    await flushPromises();
    list.applyView("mine");
    await flushPromises();
    expect(list.query.qIn).toBe("email");
  });

  it("counts as away from the default, so Reset is offered", async () => {
    const sorted = defineList<Row>({ ...definition, id: "test.searchin.sorted", defaultSort: { key: "name", direction: "asc" } });
    const { list } = await setup("/", {}, sorted);
    expect(list.canResetToDefault.value).toBe(false);
    list.query.qIn = "email";
    expect(list.canResetToDefault.value).toBe(true);
  });

  it("the select sets the field and the URL, without axe violations", async () => {
    const { wrapper, list, router } = await setup("/?q=ann");
    const select = wrapper.get("select[data-search-in]");
    expect(select.attributes("aria-label")).toBe("Search in");
    await select.setValue("email");
    await flushPromises();
    expect(list.query.qIn).toBe("email");
    expect(router.currentRoute.value.query.qin).toBe("email");
    await select.setValue("");
    expect(list.query.qIn).toBeUndefined();
    const result = await axe.run(wrapper.element as HTMLElement, axeOptions);
    expect(result.violations).toEqual([]);
  });

  it("shows no select without definition.searchIn", async () => {
    const { wrapper } = await setup("/", {}, plain);
    expect(wrapper.find("select[data-search-in]").exists()).toBe(false);
  });
});

describe("debounced search", () => {
  it("writes the query once after the pause, not per key", async () => {
    vi.useFakeTimers();
    const { wrapper, list } = await setup();
    const box = wrapper.get("input[data-list-search]");
    await box.setValue("a");
    await box.setValue("an");
    expect(list.query.q).toBe("");
    vi.advanceTimersByTime(249);
    expect(list.query.q).toBe("");
    vi.advanceTimersByTime(1);
    expect(list.query.q).toBe("an");
  });

  it("Enter searches at once", async () => {
    vi.useFakeTimers();
    const { wrapper, list } = await setup();
    const box = wrapper.get("input[data-list-search]");
    await box.setValue("ann");
    await box.trigger("keydown", { key: "Enter" });
    expect(list.query.q).toBe("ann");
  });

  it("searchDelay 0 writes at once", async () => {
    const { wrapper, list } = await setup("/", { searchDelay: 0 });
    await wrapper.get("input[data-list-search]").setValue("ann");
    expect(list.query.q).toBe("ann");
  });

  it("the box follows the query when it changes elsewhere, dropping a pending write", async () => {
    vi.useFakeTimers();
    const { wrapper, list } = await setup("/?q=old");
    const box = wrapper.get<HTMLInputElement>("input[data-list-search]");
    expect(box.element.value).toBe("old");
    await box.setValue("typing");
    list.clearFilters();
    await flushPromises();
    vi.advanceTimersByTime(500);
    expect(list.query.q).toBe("");
    expect(box.element.value).toBe("");
  });
});

describe("search scope and selection", () => {
  it("another search field clears the selection", async () => {
    const { list } = await setup("/?q=a");
    list.selection.toggle("1");
    await flushPromises();
    expect(list.selection.any.value).toBe(true);
    list.query.qIn = "email";
    await flushPromises();
    expect(list.selection.any.value).toBe(false);
  });
});
