import { flushPromises, mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import { afterEach, describe, expect, it } from "vitest";

import { defineList, queryFromUrl, queryToUrl, type List, type ListDefinition } from "../src";
import PagedTaskList from "./fixtures/PagedTaskList.vue";

// B-261126-list-url-page-size: an opt-in `size=` URL key; the remembered page size is only its default.

interface Task {
  id: string;
}

const plain = defineList<Task>({ id: "test.size.plain", rowId: (row) => row.id, columns: [{ key: "id", label: "Id" }], pageSize: 50, pageSizes: [25, 50, 100] });
const sized = defineList<Task>({ ...plain, id: "test.size.url", urlPageSize: true });

afterEach(() => {
  localStorage.clear();
});

describe("page size in the URL", () => {
  it("reads `size=100` and writes it back", () => {
    const query = queryFromUrl(sized, { size: "100" });
    expect(query.size).toBe(100);
    expect(queryToUrl(sized, query)).toEqual({ size: "100" });
  });

  it("ignores a size outside `pageSizes`", () => {
    expect(queryFromUrl(sized, { size: "7" }).size).toBeUndefined();
    expect(queryFromUrl(sized, { size: "x" }).size).toBeUndefined();
  });

  it("without `urlPageSize` neither reads nor writes `size=`", () => {
    const query = queryFromUrl(plain, { size: "100" });
    expect(query.size).toBeUndefined();
    expect(queryToUrl(plain, { ...query, size: 100 })).toEqual({});
  });
});

async function mountList(definition: ListDefinition<Task>, url: string) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(url);
  const wrapper = mount(PagedTaskList, { props: { definition }, global: { plugins: [router] } });
  const list: List<Task> = wrapper.vm.list;
  return { router, list, wrapper };
}

describe("useList with `urlPageSize`", () => {
  it("`?size=100` sets the page size over the remembered one", async () => {
    const { list } = await mountList(sized, "/?size=100");
    list.prefs.pageSize = 25;
    await flushPromises();
    expect(list.pageSize.value).toBe(100);
  });

  it("without `size=` the remembered page size applies and is not written", async () => {
    const { router, list } = await mountList(sized, "/?page=2");
    list.prefs.pageSize = 25;
    await flushPromises();
    expect(list.pageSize.value).toBe(25);
    expect(router.currentRoute.value.query.size).toBeUndefined();
  });

  it("choosing a size in the paging writes `size=`, remembers it and goes back to page 1", async () => {
    const { router, list, wrapper } = await mountList(sized, "/?page=3");
    await wrapper.get("select").setValue("100");
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ size: "100" });
    expect(list.prefs.pageSize).toBe(100);
  });

  it("a list without the option keeps the page's own `size=` key", async () => {
    const { router, list } = await mountList(plain, "/?size=7");
    list.query.q = "a";
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ size: "7", q: "a" });
  });
});
