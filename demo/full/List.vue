<script setup lang="ts">
// A whole list page as an app would have it: shell, search and filters, saved views and pins, cards on a phone, tab bar.
// It has no CSS of its own (docs/guides/list-screen.md; tests/listScreenExample.test.ts). Invented data.
import { useRoute } from "vue-router";
import {
  defineList,
  defineNav,
  navTabs,
  UiAppShell,
  UiBrand,
  UiNav,
  UiPageList,
  UiTabBar,
  UiToastHost,
  useClientList,
  usePinnedPages,
  usePins,
  useToasts,
} from "@evocaslab/ui";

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

const say = (message: string) => useToasts().push({ kind: "info", message });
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
    rowActions: [{ key: "send", label: "Send", run: (order) => say(`${order.title} sent`) }],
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
const pins = usePins(undefined, { max: 8 });
const pinned = usePinnedPages({ pins, nav: groups, lists: [{ id: "demo.full.list", to: "/full/list" }] });
</script>

<template>
  <UiAppShell title="Orders" :path="route.path" :pinned="pinned" persist-key="demo.full">
    <template #brand="{ variant }">
      <UiBrand name="Demo shop" :collapsed="variant === 'mark'">
        <template #logo><v-icon icon="mdi-storefront-outline" /></template>
      </UiBrand>
    </template>
    <template #nav="{ collapsed }">
      <UiNav :groups="groups" :url="route.path" label="Main" :collapsed="collapsed">
        <!-- The router's own links: their href carries the demo's `#`, so a new tab opens the right page. -->
        <template #link="{ item, current }">
          <RouterLink :to="item.to" class="ui-nav__link" :title="item.label" :aria-current="current ? 'page' : undefined">
            <v-icon :icon="icons[item.id]" /><span class="ui-nav__label">{{ item.label }}</span>
          </RouterLink>
        </template>
      </UiNav>
    </template>
    <template #tabbar>
      <UiTabBar :items="tabs" active="orders" label="Main">
        <template #link="{ item, current }">
          <RouterLink :to="item.to" class="ui-tabbar__link" :aria-current="current ? 'page' : undefined">
            <span class="ui-tabbar__icon"><v-icon :icon="icons[item.id]" /></span><span class="ui-tabbar__label">{{ item.label }}</span>
          </RouterLink>
        </template>
      </UiTabBar>
    </template>
    <UiPageList title="Orders" subtitle="Invented orders of a demo shop." :action="{ label: 'Add an order', icon: 'add' }" :list="list" :pins="pins" pin="orders" compact @action="say('Here your app opens its form')" />
    <UiToastHost />
  </UiAppShell>
</template>
