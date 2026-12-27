// Gaps found by the rationale records: UiListWidget retry and loading, the UiListPager phone window and the
// UiListPaging mode switch going back to page 1.
import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Component, defineComponent, h, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiListPager, UiListPaging, UiListWidget, useList, type List } from "../src";
import { cleanup, mountAttached } from "./helpers";

const Paging: Component = UiListPaging;

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

describe("UiListWidget states", () => {
  it("shows the loading state instead of the body, and the error state with a Retry that emits retry", async () => {
    const loading = mountAttached(UiListWidget, { props: { title: "Open", status: "loading" }, slots: { default: () => h("b", { class: "body" }, "3") } });
    expect(loading.find(".body").exists()).toBe(false);
    expect(loading.find("[role=status][aria-busy=true]").exists()).toBe(true);
    const failed = mountAttached(UiListWidget, { props: { title: "Open", status: "error", error: "x" }, slots: { default: () => h("b", { class: "body" }, "3") } });
    expect(failed.find(".body").exists()).toBe(false);
    expect(failed.find("[role=alert]").exists()).toBe(true);
    await failed.get("[role=alert] button").trigger("click");
    expect(failed.emitted("retry")).toHaveLength(1);
    const ready = mountAttached(UiListWidget, { props: { title: "Open", status: "ready" }, slots: { default: () => h("b", { class: "body" }, "3") } });
    expect(ready.find(".body").exists()).toBe(true);
  });
});

describe("UiListPager on a phone", () => {
  it("shows a window of 3 page numbers on a phone and the wider window otherwise", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }));
    const phone = mountAttached(UiListPager, { props: { total: 200, sizes: [10], page: 10, size: 10 } });
    const near = phone.findAll(".ui-pager__num").map((b) => b.text());
    expect(near).toEqual(expect.arrayContaining(["9", "10", "11"]));
    expect(near).not.toContain("8");
    expect(near).not.toContain("12");
    cleanup();
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
    const wide = mountAttached(UiListPager, { props: { total: 200, sizes: [10], page: 10, size: 10 } });
    expect(wide.findAll(".ui-pager__num").length).toBeGreaterThan(3);
  });
});

describe("UiListPaging mode switch", () => {
  it("goes back to page 1 when the mode changes between pages and load more", async () => {
    localStorage.clear();
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
    await router.push("/");
    const rows = Array.from({ length: 50 }, (_, i) => ({ id: String(i), name: `N${String(i)}` }));
    const definition = defineList<{ id: string; name: string }>({
      id: "paging-mode",
      rowId: (row) => row.id,
      columns: [{ key: "name", label: "Name" }],
      pageSizes: [10],
      loadMore: true,
    });
    let list!: List<{ id: string; name: string }>;
    const Host = defineComponent({
      setup() {
        list = useList(definition, { rows: ref(rows.slice(0, 10)), total: ref(50), error: ref<unknown>(null) });
        return () => h(Paging, { list });
      },
    });
    const w = mountAttached(Host, { global: { plugins: [router] } });
    await flushPromises();
    list.query.page = 3;
    await flushPromises();
    expect(list.query.page).toBe(3);
    await w.get(".ui-paging__mode button:last-child").trigger("click");
    await flushPromises();
    expect(list.prefs.paging).toBe("more");
    expect(list.query.page).toBe(1);
    list.query.page = 2;
    await flushPromises();
    await w.get(".ui-paging__mode button:first-child").trigger("click");
    await flushPromises();
    expect(list.prefs.paging).toBe("pages");
    expect(list.query.page).toBe(1);
  });
});
