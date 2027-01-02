<script setup lang="ts">
import { computed, defineComponent, h, provide, ref } from "vue";

import {
  applyListQuery,
  browserSavedViewsStore,
  dashboardTarget,
  dashboardViews,
  UiDashboard,
  uiDashboardTargetKey,
  UiSavedViewsMenu,
  UiToastHost,
  useClientList,
  useDashboard,
  type DashboardDefinition,
} from "@evocaslab/ui";

import { orderList, orders } from "../data/orders";

// One store for the list page's views and the tiles that show them.
const views = browserSavedViewsStore();
const definition: DashboardDefinition = { id: "demo-views", widgets: [] };
const orderViews = dashboardViews({
  definition: orderList,
  label: "Orders",
  store: views,
  // The app asks its server for the query it gets; here the rows are at hand.
  source: (query) => {
    const found = computed(() => applyListQuery(orders, orderList, query.value));
    return { rows: computed(() => found.value.rows), total: computed(() => found.value.total) };
  },
  to: "/full/list",
});
// An app provides this once: every views menu of these lists then offers "Add to dashboard".
provide(uiDashboardTargetKey, dashboardTarget(definition, { views: [orderViews] }));

const list = useClientList(orderList, orders, { viewsStore: views });

// The dashboard is another page in an app: it reads the saved dashboards when it opens.
const Desk = defineComponent(() => {
  const dashboard = useDashboard(definition, { views: [orderViews] });
  return () => h(UiDashboard, { definition, dashboard, label: "Order desk" });
});
const page = ref<"desk" | "list">("list");
</script>

<template>
  <div style="display: grid; gap: 0.75rem">
    <div style="display: flex; flex-wrap: wrap; gap: 0.5rem">
      <button type="button" class="ui-btn" :aria-pressed="page === 'list'" @click="page = 'list'">Order list</button>
      <button type="button" class="ui-btn" :aria-pressed="page === 'desk'" @click="page = 'desk'">Order desk</button>
    </div>
    <div v-if="page === 'list'" data-testid="views-list" style="display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem">
      <label>
        Search orders
        <input v-model="list.query.q" type="search" />
      </label>
      <UiSavedViewsMenu :list="list" />
    </div>
    <Desk v-else />
    <UiToastHost />
  </div>
</template>
