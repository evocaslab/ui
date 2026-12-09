import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, useList, type List } from "../src";
import { cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

interface Row {
  id: string;
}

const definition = defineList<Row>({
  id: "test.filter-modes",
  rowId: (row) => row.id,
  columns: [{ key: "id", label: "Id", pinned: true }],
  calendar: true,
  filters: [
    { key: "status", label: "Status", kind: "text" },
    { key: "day", label: "Day", kind: "text", modes: ["calendar"] },
  ],
});

async function build(): Promise<List<Row>> {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  localStorage.clear();
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) });
      return () => null;
    },
  });
  mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return list;
}

const keys = (items: readonly { key: string }[]): string[] => items.map((item) => item.key);

describe("filter modes", () => {
  it("hides a filter outside its modes, drops its chip, and keeps the value for the way back", async () => {
    const list = await build();
    list.setView("table");
    list.setFilter("day", ["mon"]);
    await flushPromises();
    expect(list.filterApplies("day")).toBe(false);
    expect(list.filterApplies("status")).toBe(true);
    expect(keys(list.shownFilters.value)).toEqual(["status"]);
    expect(keys(list.active.value)).toEqual([]);
    expect(list.query.filters["day"]).toEqual(["mon"]);
    list.setView("calendar");
    await flushPromises();
    expect(list.filterApplies("day")).toBe(true);
    expect(keys(list.shownFilters.value)).toEqual(["status", "day"]);
    expect(keys(list.active.value)).toEqual(["day"]);
  });
});
