<script setup lang="ts">
// A whole list page as an app would have it: shell, search and filters, cards on a phone, tab bar. Invented data.
import { useRoute, useRouter } from "vue-router";
import { defineList, defineNav, navTabs, UiAppShell, UiBrand, UiNav, UiPageList, useClientList } from "@evocaslab/ui";

interface Order {
  id: string;
  title: string;
  customer: string;
  status: string;
}

const goods = ["Garden chairs", "Desk lamps", "Tea crates", "Bike racks", "Wall shelves", "Rain barrels"];
const customers = ["Alex Example", "Sam Sample", "Kim Placeholder", "Robin Test"];
const statuses = ["new", "packing", "sent"];
const orders: Order[] = Array.from({ length: 24 }, (_, at) => ({
  id: String(1001 + at),
  title: `${goods[at % goods.length] ?? ""}, order ${String(1001 + at)}`,
  customer: customers[at % customers.length] ?? "",
  status: statuses[at % statuses.length] ?? "",
}));

const list = useClientList(
  defineList<Order>({
    id: "demo.full.list",
    rowId: (order) => order.id,
    pageSize: 8,
    columns: [
      { key: "title", label: "Order", sortable: true, pinned: true },
      { key: "customer", label: "Customer", sortable: true },
      { key: "status", label: "Status", sortable: true },
    ],
    filters: [{ key: "status", label: "Status", kind: "multi", options: statuses.map((value) => ({ value, label: value })) }],
  }),
  orders,
);

const groups = defineNav([
  {
    id: "main",
    label: "Demo",
    items: [
      { id: "orders", label: "Orders", to: "/full/list", tabbar: true },
      { id: "components", label: "Components", to: "/", exact: true, tabbar: true },
      { id: "start", label: "Getting started", to: "/getting-started", tabbar: true },
    ],
  },
]);
const tabs = navTabs(groups);
const icons: Record<string, string> = { orders: "mdi-package-variant", components: "mdi-view-grid-outline", start: "mdi-book-open-outline" };
const route = useRoute();
const router = useRouter();
const go = (item: { to: string }): void => void router.push(item.to);
</script>

<template>
  <UiAppShell title="Orders" :path="route.path" :tabs="tabs" tab-active="orders" persist-key="demo.full" @navigate="go">
    <template #brand="{ variant }">
      <UiBrand name="Demo shop" :collapsed="variant === 'mark'">
        <template #logo><v-icon icon="mdi-storefront-outline" /></template>
      </UiBrand>
    </template>
    <template #nav="{ collapsed }">
      <UiNav :groups="groups" :url="route.path" label="Main" :collapsed="collapsed" @navigate="go">
        <template #icon="{ item }"><v-icon :icon="icons[item.id]" /></template>
      </UiNav>
    </template>
    <template #tab-icon="{ item }"><v-icon :icon="icons[item.id]" /></template>
    <div class="pa-4"><UiPageList title="Orders" subtitle="Invented orders of a demo shop." :list="list" /></div>
  </UiAppShell>
</template>
