<script setup lang="ts">
// The one list screen of "Use your brand": the same markup and the same definition under every kit. It has no style
// of its own, so whatever differs between two kits comes from the kit's values. Invented data.
import { provide } from "vue";

import { defineList, uiListConfigKey, UiListPaging, UiListToolbar, UiListView, useClientList } from "@evocaslab/ui";

interface Order {
  id: string;
  title: string;
  customer: string;
  status: string;
}

const goods = ["Garden chairs", "Desk lamps", "Tea crates", "Bike racks", "Wall shelves"];
const customers = ["Alex Example", "Sam Sample", "Kim Placeholder", "Robin Test"];
const statuses = ["New", "Packing", "Sent"];
const orders: Order[] = Array.from({ length: 12 }, (_, at) => ({
  id: String(1001 + at),
  title: `${goods[at % goods.length] ?? ""} ${String(1001 + at)}`,
  customer: customers[at % customers.length] ?? "",
  status: statuses[at % statuses.length] ?? "",
}));

const list = useClientList(
  defineList<Order>({
    id: "demo.brand.orders",
    rowId: (order) => order.id,
    selectable: true,
    pageSize: 4,
    columns: [
      { key: "title", label: "Order", sortable: true, pinned: true },
      { key: "customer", label: "Customer", sortable: true },
      { key: "status", label: "Status", sortable: true },
    ],
    filters: [{ key: "status", label: "Status", kind: "multi", options: statuses.map((value) => ({ value, label: value })) }],
  }),
  orders,
);
// The page has a search of its own: this one's landmark needs another name (axe `landmark-unique`).
provide(uiListConfigKey, { text: { groupFind: "Find orders" } });
</script>

<template>
  <div data-testid="brand-list">
    <UiListToolbar :list="list" :saved-views="false" :share="false" />
    <UiListView :list="list" label="Orders" />
    <UiListPaging :list="list" />
  </div>
</template>
