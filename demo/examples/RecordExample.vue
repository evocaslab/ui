<script setup lang="ts">
import { shallowRef, watch } from "vue";

import { defineRecord, serverList, UiListPaging, UiListToolbar, UiListView, UiRecordFacts } from "@evocaslab/ui";

interface Order {
  id: string;
  name: string;
  customer: string;
  status: string;
  due: string | null;
  items: number;
  tags: string[];
}

// The server of this demo: it holds the rows, and answers and saves like an API.
const stored: Order[] = ["Garden chairs", "Desk lamps", "Tea crates", "Bike racks", "Wall shelves", "Rain barrels", "Door mats"].map((name, at) => ({
  id: String(1001 + at),
  name,
  customer: ["Alex Example", "Sam Sample", "Kim Placeholder"][at % 3] ?? "",
  status: ["new", "packing", "late"][at % 3] ?? "",
  due: at === 1 ? null : `2026-03-${String(5 + at * 3).padStart(2, "0")}`,
  items: 1250 - at * 170,
  tags: at % 2 === 0 ? ["gift", "fragile"] : [],
}));
function save(id: string, change: Partial<Order>): Promise<void> {
  Object.assign(stored.find((order) => order.id === id) ?? {}, change);
  return Promise.resolve();
}

// The one description: the list, its filters and sorts, the facts below and the edit in both read it.
const orders = defineRecord({
  id: "demo.record",
  rowId: (order: Order) => order.id,
  title: "name",
  pageSize: 4,
  urlPrefix: "r.",
  locale: "en-GB",
  defaultSort: { key: "name", direction: "asc" },
  fields: {
    name: { label: "Order", sort: true },
    customer: { label: "Customer", edit: { kind: "text", save: (order, customer) => save(order.id, { customer }) } },
    status: {
      label: "Status",
      options: [{ value: "new", label: "New" }, { value: "packing", label: "Packing" }, { value: "late", label: "Late" }],
      filter: "multi",
      tone: (order) => (order.status === "late" ? "warning" : undefined),
      edit: { kind: "enum", save: (order, status) => save(order.id, { status }) },
    },
    due: { label: "Due", kind: "date", sort: true, filter: "date-range" },
    items: { label: "Items", kind: "count", sort: true },
    tags: { label: "Tags", kind: "tags", visible: false },
  },
});

// `request.filters` and `request.sort` know the record's keys: `request.filters.owner` does not compile.
const list = serverList(orders, {
  fetch: ({ q, filters, ranges, sort, offset, limit }) => {
    const found = stored.filter(
      (order) =>
        order.name.toLowerCase().includes(q.toLowerCase()) &&
        (filters.status?.includes(order.status) ?? true) &&
        (ranges.due === undefined || (order.due !== null && order.due >= (ranges.due.from ?? "") && order.due <= (ranges.due.to ?? "9999"))),
    );
    const [first] = sort;
    if (first !== undefined) {
      const sign = first.direction === "asc" ? 1 : -1;
      found.sort((a, b) => sign * String(a[first.key] ?? "").localeCompare(String(b[first.key] ?? ""), "en", { numeric: true }));
    }
    return Promise.resolve({ rows: found.slice(offset, offset + limit).map((order) => ({ ...order })), total: found.length });
  },
});

// The facts load their own record, as a detail page does: the order stays open when a filter drops it from the list.
const read = (id: string): Order | undefined => {
  const order = stored.find((candidate) => candidate.id === id);
  return order === undefined ? undefined : { ...order };
};
const opened = shallowRef(read("1001"));
watch(list.rows, () => {
  opened.value = read(opened.value?.id ?? "");
});
</script>

<template>
  <UiListToolbar :list="list" />
  <UiListView :list="list" label="Orders" @row-click="(order) => (opened = read(order.id))" />
  <UiListPaging :list="list" />
  <section v-if="opened" class="ui-card" aria-labelledby="record-example-title">
    <h3 id="record-example-title" class="ui-card__title">{{ opened.name }}</h3>
    <UiRecordFacts :record="orders" :row="opened" @saved="list.refresh?.()" />
  </section>
</template>
