<script setup lang="ts">
// A whole dashboard page as an app would have it: shell, key figures first, charts that span two columns on a wide
// screen, recent orders and a tab bar on a phone. Invented data.
import { useRoute, useRouter } from "vue-router";
import {
  defineNav,
  navTabs,
  UiAppShell,
  UiBrand,
  UiChart,
  UiNav,
  UiPageBlock,
  UiPageDashboard,
  UiStatCard,
  UiTabBar,
  type ChartRow,
  type ChartSpec,
} from "@evocaslab/ui";

interface StatItem {
  label: string;
  value: string | number;
  note: string;
  attention?: boolean;
}

const stats: readonly StatItem[] = [
  { label: "Open orders", value: 18, note: "3 waiting to pack", attention: true },
  { label: "Sales today", value: "4 820", note: "+12 % from last week" },
  { label: "Sent today", value: 31, note: "On schedule" },
  { label: "Late deliveries", value: 2, note: "Over 48 hours", attention: true },
  { label: "New customers", value: 9, note: "Since Monday" },
  { label: "Average basket", value: "155", note: "Last 7 days" },
];

const ordersByDay: ChartRow[] = [
  { day: "Mon", orders: 21 },
  { day: "Tue", orders: 34 },
  { day: "Wed", orders: 29 },
  { day: "Thu", orders: 48 },
  { day: "Fri", orders: 40 },
  { day: "Sat", orders: 26 },
  { day: "Sun", orders: 18 },
];

const ordersSpec: ChartSpec = {
  kind: "bar",
  title: "Orders per weekday",
  summary: "Orders peak on Thursday at 48 and dip on Sunday at 18.",
  x: { field: "day", label: "Weekday" },
  y: { field: "orders", label: "Orders", unit: "pcs" },
};

const channels: ChartRow[] = [
  { channel: "Web", orders: 112 },
  { channel: "Phone", orders: 44 },
  { channel: "Store", orders: 38 },
  { channel: "Partner", orders: 22 },
];

const channelsSpec: ChartSpec = {
  kind: "bar",
  title: "Orders by channel",
  summary: "Web brings 112 orders, ahead of Phone (44), Store (38) and Partner (22).",
  x: { field: "channel", label: "Channel" },
  y: { field: "orders", label: "Orders", unit: "pcs" },
};

const recentOrders = [
  { id: "1024", title: "Garden chairs", customer: "Alex Example", status: "new" },
  { id: "1023", title: "Desk lamps", customer: "Sam Sample", status: "packing" },
  { id: "1022", title: "Tea crates", customer: "Kim Placeholder", status: "sent" },
  { id: "1021", title: "Bike racks", customer: "Robin Test", status: "sent" },
] as const;

const groups = defineNav([
  {
    id: "main",
    label: "Demo",
    items: [
      { id: "dashboard", label: "Dashboard", to: "/full/dashboard", tabbar: true },
      { id: "orders", label: "Orders", to: "/full/list", tabbar: true },
      { id: "components", label: "Components", to: "/", exact: true, tabbar: true },
      { id: "start", label: "Getting started", to: "/getting-started", tabbar: true },
    ],
  },
]);
const tabs = navTabs(groups);
const icons: Record<string, string> = {
  dashboard: "mdi-view-dashboard-outline",
  orders: "mdi-package-variant",
  components: "mdi-view-grid-outline",
  start: "mdi-book-open-outline",
};
const route = useRoute();
const router = useRouter();
</script>

<template>
  <UiAppShell title="Dashboard" :path="route.path" persist-key="demo.full">
    <template #brand="{ variant }">
      <UiBrand name="Demo shop" :collapsed="variant === 'mark'">
        <template #logo><v-icon icon="mdi-storefront-outline" /></template>
      </UiBrand>
    </template>
    <template #nav="{ collapsed }">
      <UiNav :groups="groups" :url="route.path" label="Main" :collapsed="collapsed">
        <template #link="{ item, current }">
          <RouterLink :to="item.to" class="ui-nav__link" :title="item.label" :aria-current="current ? 'page' : undefined">
            <v-icon :icon="icons[item.id]" /><span class="ui-nav__label">{{ item.label }}</span>
          </RouterLink>
        </template>
      </UiNav>
    </template>
    <template #tabbar>
      <UiTabBar :items="tabs" active="dashboard" label="Main">
        <template #link="{ item, current }">
          <RouterLink :to="item.to" class="ui-tabbar__link" :aria-current="current ? 'page' : undefined">
            <span class="ui-tabbar__icon"><v-icon :icon="icons[item.id]" /></span><span class="ui-tabbar__label">{{ item.label }}</span>
          </RouterLink>
        </template>
      </UiTabBar>
    </template>

    <UiPageDashboard title="Dashboard" subtitle="Invented overview of a demo shop." status="ready">
      <!-- The figures have a row of their own, so none of them is stretched to the height of a chart beside it. -->
      <div class="ui-page__grid ui-page__block--row">
        <UiStatCard
          v-for="stat in stats"
          :key="stat.label"
          :label="stat.label"
          :value="stat.value"
          :note="stat.note"
          :attention="stat.attention === true"
        />
      </div>

      <UiPageBlock title="This week" description="Daily volume across the last seven days." :span="2">
        <UiChart :spec="ordersSpec" :rows="ordersByDay" :height="260" />
      </UiPageBlock>

      <UiPageBlock title="Sales channels" description="Where this week's orders came from." :span="2">
        <UiChart :spec="channelsSpec" :rows="channels" :height="260" />
      </UiPageBlock>

      <UiPageBlock
        title="Recent orders"
        description="Latest activity from the order queue."
        :span="2"
        :more="{ label: 'All orders', to: '#/full/list' }"
        @navigate="router.push('/full/list')"
      >
        <ul class="ui-page__rows">
          <li v-for="order in recentOrders" :key="order.id">
            <RouterLink to="/full/list" class="ui-page__row">
              <span class="ui-page__row-text">
                <span class="ui-page__row-title">{{ order.title }}, order {{ order.id }}</span>
                <span class="ui-page__row-note">{{ order.customer }}</span>
              </span>
              <span class="ui-page__row-end">{{ order.status }}</span>
            </RouterLink>
          </li>
        </ul>
      </UiPageBlock>
    </UiPageDashboard>
  </UiAppShell>
</template>
