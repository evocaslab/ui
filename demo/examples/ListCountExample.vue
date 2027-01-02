<script setup lang="ts">
import { computed } from "vue";

import { applyListQuery, UiStatCard, useListWidget, type ListWidgetQuery } from "@evocaslab/ui";

// The definition of the whole page at `#/full/list`: a count card is a view of that list, like a widget.
import { orderList, orders } from "../data/orders";

// `top: 0` asks only for the count. With a server, give `source` a function and fetch the total for its query.
function orderCount(query: ListWidgetQuery) {
  return useListWidget(orderList, {
    query,
    top: 0,
    source: (request) => {
      const found = computed(() => applyListQuery(orders, orderList, request.value));
      return { rows: computed(() => found.value.rows), total: computed(() => found.value.total) };
    },
  });
}

const fresh = orderCount({ filters: { status: ["new"] } });
const chairs = orderCount({ q: "chairs" });
const every = orderCount({});
</script>

<template>
  <!-- Each card shows the total of its query and opens the list with the same filter -->
  <div data-count-cards style="display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: 0.75rem">
    <UiStatCard label="New orders" :list="fresh" to="/full/list" />
    <UiStatCard label="Chair orders" :list="chairs" to="/full/list" />
    <UiStatCard label="Every order" :list="every" to="/full/list" />
  </div>
</template>
