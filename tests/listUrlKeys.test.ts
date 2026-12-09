import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { describe, expect, it } from "vitest";

import { defineList, queryFromUrl, queryToUrl, useList, type List, type ListDefinition } from "../src";

// B-261126-list-engine-url-keys: a definition chooses its filter key prefix, and `useList` keeps the page's own keys.

interface Task {
  id: string;
  status: string;
}

const filters = [
  {
    key: "status",
    label: "Status",
    kind: "multi" as const,
    options: [
      { value: "open", label: "Open" },
      { value: "done", label: "Done" },
    ],
  },
];

const prefixed = defineList<Task>({ id: "test.url.prefixed", rowId: (row) => row.id, columns: [{ key: "status", label: "Status" }], filters });
const bare = defineList<Task>({ ...prefixed, id: "test.url.bare", urlFilterPrefix: "" });

describe("filter keys in the URL", () => {
  it("a bare-key definition reads and writes `status=` and ignores `f.status`", () => {
    const query = queryFromUrl(bare, { status: "open,done", status_not: "", "f.status": "done" });
    expect(query.filters).toEqual({ status: ["open", "done"] });
    expect(queryToUrl(bare, query)).toEqual({ status: "open,done" });
    expect(queryFromUrl(bare, { "f.status": "done" }).filters).toEqual({});
  });

  it("a bare-key definition writes its exclusions as `<key>_not`", () => {
    const query = queryFromUrl(bare, { status_not: "done" });
    expect(query.exclude).toEqual({ status: ["done"] });
    expect(queryToUrl(bare, query)).toEqual({ status_not: "done" });
  });

  it("the default stays `f.<key>`, so existing links keep working", () => {
    const query = queryFromUrl(prefixed, { "f.status": "open", status: "done" });
    expect(query.filters).toEqual({ status: ["open"] });
    expect(queryToUrl(prefixed, query)).toEqual({ "f.status": "open" });
  });
});

async function mountList(definition: ListDefinition<Task>, url: string) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(url);
  let list!: List<Task>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([]), total: ref(0), loading: ref(false), error: ref(null) });
      return () => h("div");
    },
  });
  mount(Host, { global: { plugins: [router] } });
  return { router, list };
}

describe("useList keeps the page's own query keys", () => {
  it("keeps `view=x` after a filter change and drops only its own stale keys", async () => {
    const { router, list } = await mountList(prefixed, "/?view=x&page=3&f.status=done");
    list.setFilter("status", ["open"]);
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ view: "x", "f.status": "open" });
    list.clearFilters();
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ view: "x" });
  });

  it("with bare keys too, and a shared view's name goes on the first change as before", async () => {
    const { router, list } = await mountList(bare, "/?view=x&sv=Mine&status=done");
    list.setFilter("status", ["open"]);
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ view: "x", status: "open" });
  });
});
