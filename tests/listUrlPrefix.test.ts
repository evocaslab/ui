import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { describe, expect, it } from "vitest";

import { defineList, queryFromUrl, queryToUrl, useList, type List } from "../src";

// B-261127-ui-list-url-prefix: `urlPrefix` puts every URL key of a list behind a prefix, so two lists share a route.

interface Item {
  id: string;
  status: string;
  name: string;
}

const base = defineList<Item>({
  id: "test.prefix.base",
  rowId: (row) => row.id,
  columns: [
    { key: "name", label: "Name", sortable: true },
    { key: "status", label: "Status" },
  ],
  filters: [
    {
      key: "status",
      label: "Status",
      kind: "multi",
      options: [
        { value: "open", label: "Open" },
        { value: "done", label: "Done" },
      ],
    },
  ],
  searchIn: [{ key: "name", label: "Name" }],
  groupBy: ["status"],
  pageSizes: [25, 50],
  urlPageSize: true,
  urlView: { key: "view" },
});
const inv = defineList<Item>({ ...base, id: "test.prefix.inv", urlPrefix: "inv." });
const ord = defineList<Item>({ ...base, id: "test.prefix.ord", urlPrefix: "ord." });

describe("urlPrefix", () => {
  it("reads and writes only `inv.`-prefixed keys", () => {
    const url = {
      "inv.page": "2",
      "inv.q": "box",
      "inv.qin": "name",
      "inv.sort": "-name",
      "inv.group": "status",
      "inv.size": "50",
      "inv.f.status": "open",
      "inv.f.status_not": "done",
      page: "9",
      q: "other",
      sort: "name",
      "f.status": "done",
    };
    const query = queryFromUrl(inv, url);
    expect(query).toMatchObject({ page: 2, q: "box", qIn: "name", sort: { key: "name", direction: "desc" }, group: "status", size: 50 });
    expect(query.filters).toEqual({ status: ["open"] });
    expect(query.exclude).toEqual({ status: ["done"] });
    expect(queryToUrl(inv, query)).toEqual(Object.fromEntries(Object.entries(url).filter(([key]) => key.startsWith("inv."))));
  });

  it("without the option the keys stay exactly as before", () => {
    const query = queryFromUrl(base, { page: "2", q: "box", sort: "-name", "f.status": "open" });
    expect(queryToUrl(base, query)).toEqual({ page: "2", q: "box", sort: "-name", "f.status": "open" });
  });
});

describe("two lists on one route", () => {
  it("keep their search, page and sort apart", async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
    await router.push("/?tab=stock&inv.page=3&ord.q=late");
    let first!: List<Item>;
    let second!: List<Item>;
    const source = () => ({ rows: ref<Item[]>([]), total: ref(0), loading: ref(false), error: ref(null) });
    const Host = defineComponent({
      setup() {
        first = useList(inv, source());
        second = useList(ord, source());
        return () => h("div");
      },
    });
    mount(Host, { global: { plugins: [router] } });
    expect(first.query).toMatchObject({ page: 3, q: "" });
    expect(second.query).toMatchObject({ page: 1, q: "late" });

    first.query.sort = { key: "name", direction: "desc" };
    await flushPromises();
    second.query.page = 2;
    await flushPromises();
    first.query.q = "box";
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({ tab: "stock", "inv.q": "box", "inv.sort": "-name", "ord.q": "late", "ord.page": "2" });
    expect(second.query).toMatchObject({ page: 2, q: "late", sort: null });
    expect(first.query.page).toBe(1);
  });
});
