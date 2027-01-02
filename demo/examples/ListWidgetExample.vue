<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch, type Ref } from "vue";

import { applyListQuery, UiListDashboard, UiListWidget, useListWidget, type ListQuery, type ListWidgetQuery } from "@evocaslab/ui";

// The definition of the whole page at `#/full/list`: the widgets and the page share their columns, filters and sort.
import { orderList, orders, type Order } from "../data/orders";

const serverFails = ref(false);

// The app's own fetch. `query` is the widget's filter, sort and number of rows (`size`): with a query library it is the
// request's key, so two widgets that ask for the same thing share one request.
function orderSource(query: Ref<ListQuery>, asked: Ref<number>, fails: () => boolean) {
  const rows = shallowRef<readonly Order[]>([]);
  const total = ref(0);
  const loading = ref(false);
  const error = ref<unknown>(null);
  // Whose rows these are: until the answer to a changed query is there, the widget shows its placeholder.
  const answered = shallowRef<ListQuery>();
  const isPrevious = computed(() => answered.value !== query.value);
  let timer: ReturnType<typeof setTimeout> | undefined;
  function load(): void {
    clearTimeout(timer);
    loading.value = true;
    timer = setTimeout(() => {
      // A string is a cause the user may read; any other error shows the generic text.
      error.value = fails() ? "The order service did not answer." : null;
      if (error.value === null) {
        ({ rows: rows.value, total: total.value } = applyListQuery(orders, orderList, query.value));
        answered.value = query.value;
      }
      loading.value = false;
    }, 300);
  }
  watch([query, asked], load, { immediate: true });
  onBeforeUnmount(() => {
    clearTimeout(timer);
  });
  return { rows, total, loading, error, isPrevious };
}

function orderWidget(query: () => ListWidgetQuery, top?: number, fails = (asked: number) => asked > 0 && serverFails.value) {
  const asked = ref(0);
  return useListWidget(orderList, {
    query,
    top,
    source: (request) => orderSource(request, asked, () => fails(asked.value)),
    refresh: () => {
      asked.value += 1;
    },
  });
}

const status = ref("new");
const chosen = orderWidget(() => ({ filters: { status: [status.value] }, sort: { key: "title", direction: "asc" } }));
const sent = orderWidget(() => ({ filters: { status: ["sent"] } }), 3);
const all = orderWidget(() => ({}), 0);

// Rows the page already holds need no request state.
const pianos = useListWidget(orderList, {
  query: { q: "piano" },
  source: (query) => {
    const found = computed(() => applyListQuery(orders, orderList, query.value));
    return { rows: computed(() => found.value.rows), total: computed(() => found.value.total) };
  },
});
const waiting = useListWidget(orderList, { top: 3, source: { rows: ref([]), loading: ref(true) } });
// Fails at first; its Retry works.
const broken = orderWidget(() => ({}), 5, (asked) => asked === 0);

// One refresh control for the whole dashboard.
function refreshAll(fails: boolean): void {
  serverFails.value = fails;
  for (const widget of [chosen, sent, all]) void widget.refresh();
}
</script>

<template>
  <div style="display: grid; gap: 0.75rem">
    <div style="display: flex; flex-wrap: wrap; align-items: end; gap: 0.5rem">
      <label>
        Status
        <select v-model="status">
          <option>new</option>
          <option>packing</option>
          <option>sent</option>
        </select>
      </label>
      <button type="button" class="ui-btn" @click="refreshAll(false)">Refresh all</button>
      <button type="button" class="ui-btn" data-demo-state="widget-old-rows" @click="refreshAll(true)">Refresh, and the server fails</button>
    </div>
    <UiListDashboard label="Orders">
      <UiListWidget title="Orders to look at" :list="chosen" to="/full/list" />
      <UiListWidget title="Sent orders" :list="sent" to="/full/list" />
      <UiListWidget title="All orders" :list="all" to="/full/list" />
      <UiListWidget data-demo-state="widget-empty" title="Pianos" :list="pianos" to="/full/list" />
      <UiListWidget data-demo-state="widget-loading" title="Still loading" :list="waiting" to="/full/list" />
      <UiListWidget data-demo-state="widget-failed" title="Broken source" :list="broken" to="/full/list" />
    </UiListDashboard>
  </div>
</template>
