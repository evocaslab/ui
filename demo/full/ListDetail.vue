<script setup lang="ts">
// A whole list-and-detail page: one address per item (`/full/listdetail/:id`), two views on a phone and two panes on a
// wide screen, with one Back returning to the list. Rows are real links (Ctrl+click opens a new tab); Enter opens and
// moves focus to the heading, Esc returns to the row, and j/k moves the row while the pane follows. Invented data.
import { computed, onBeforeUnmount, reactive, useTemplateRef, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  defineNav,
  defineRecord,
  navTabs,
  UiAppShell,
  UiBrand,
  UiListView,
  UiNav,
  UiPageBlock,
  UiPageDetail,
  UiPageHeader,
  UiRecordFacts,
  UiTabBar,
  useClientList,
} from "@evocaslab/ui";
import { UiListDetail } from "@evocaslab/ui/layouts";

interface Order {
  id: string;
  title: string;
  customer: string;
  status: string;
  total: string;
  note: string;
}

const goods = ["Garden chairs", "Desk lamps", "Tea crates", "Bike racks", "Wall shelves", "Rain barrels"];
const customers = ["Alex Example", "Sam Sample", "Kim Placeholder", "Robin Test"];
const statuses = ["new", "packing", "sent"];
const orders = reactive<Order[]>(
  Array.from({ length: 12 }, (_, at) => ({
    id: String(1001 + at),
    title: `${goods[at % goods.length] ?? ""}, order ${String(1001 + at)}`,
    customer: customers[at % customers.length] ?? "",
    status: statuses[at % statuses.length] ?? "",
    total: `${String(45 + at * 15)}.00 EUR`,
    note: "An invented order of a demo shop.",
  })),
);

const route = useRoute();
const router = useRouter();
const listDetail = useTemplateRef<InstanceType<typeof UiListDetail>>("listDetail");

const selectedId = computed(() => {
  const raw = route.params.id;
  return typeof raw === "string" && raw !== "" ? raw : undefined;
});

const selectedOrder = computed(() => orders.find((order) => order.id === selectedId.value));

// One description for the rows, the facts in the pane and the edit of the status in both.
const record = defineRecord({
  id: "demo.full.listdetail",
  rowId: (order: Order) => order.id,
  rowHref: (order) => router.resolve({ path: `/full/listdetail/${order.id}`, query: route.query }).href,
  title: "title",
  pageSize: 20,
  fields: {
    title: { label: "Order" },
    customer: { label: "Customer" },
    status: {
      label: "Status",
      options: statuses.map((status) => ({ value: status, label: status })),
      edit: {
        kind: "enum",
        save: (order, status) => {
          order.status = status;
          return Promise.resolve();
        },
      },
    },
    id: { label: "Order ID", visible: false },
    total: { label: "Total", align: "end", visible: false },
  },
});
const list = useClientList(record, orders);

const FOLLOW_DELAY_MS = 150;
let followTimer: ReturnType<typeof setTimeout> | undefined;

function clearFollowTimer(): void {
  if (followTimer !== undefined) {
    clearTimeout(followTimer);
    followTimer = undefined;
  }
}

// With the pane open, moving with j/k updates the pane after 150 ms while keeping focus in the list.
watch(
  () => list.focusedId.value,
  (focused) => {
    clearFollowTimer();
    if (selectedId.value === undefined || focused === null || focused === selectedId.value) return;
    followTimer = setTimeout(() => {
      followTimer = undefined;
      if (selectedId.value !== undefined && list.focusedId.value !== null && list.focusedId.value !== selectedId.value) {
        listDetail.value?.open(list.focusedId.value, { focus: false });
      }
    }, FOLLOW_DELAY_MS);
  },
);

watch(selectedId, (next) => {
  if (next === undefined) clearFollowTimer();
});

onBeforeUnmount(clearFollowTimer);

function onOpen(id: string, { replace }: { replace: boolean }): void {
  clearFollowTimer();
  const target = { path: `/full/listdetail/${id}`, query: route.query };
  if (replace) void router.replace(target);
  else void router.push(target);
}

function onClose({ back }: { back: boolean }): void {
  clearFollowTimer();
  if (back) router.back();
  else void router.replace({ path: "/full/listdetail", query: route.query });
}

const groups = defineNav([
  {
    id: "main",
    label: "Demo",
    items: [
      { id: "listdetail", label: "Orders", to: "/full/listdetail", tabbar: true },
      { id: "components", label: "Components", to: "/", exact: true, tabbar: true },
      { id: "start", label: "Getting started", to: "/getting-started", tabbar: true },
    ],
  },
]);
const tabs = navTabs(groups);
const icons: Record<string, string> = { listdetail: "mdi-view-split-vertical", components: "mdi-view-grid-outline", start: "mdi-book-open-outline" };
</script>

<template>
  <UiAppShell title="Orders" :path="route.path" persist-key="demo.full">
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
      <UiTabBar :items="tabs" active="listdetail" label="Main">
        <template #link="{ item, current }">
          <RouterLink :to="item.to" class="ui-tabbar__link" :aria-current="current ? 'page' : undefined">
            <span class="ui-tabbar__icon"><v-icon :icon="icons[item.id]" /></span><span class="ui-tabbar__label">{{ item.label }}</span>
          </RouterLink>
        </template>
      </UiTabBar>
    </template>
    <div class="pa-4">
      <UiListDetail ref="listDetail" :item-id="selectedId" persist-key="demo.listdetail" detail-label="Order details" @open="onOpen" @close="onClose">
        <template #list="{ open }">
          <UiPageHeader title="Orders" subtitle="Choose an order to open it." />
          <div style="margin-block-start: 1rem" data-testid="order-list">
            <UiListView :list="list" label="Orders" @row-click="(row) => open(row.id)" />
          </div>
        </template>
        <template #detail="{ split, itemId, headingLevel, close }">
          <UiPageDetail
            :title="selectedOrder?.title ?? `Order ${itemId}`"
            :subtitle="selectedOrder?.customer"
            :heading-level="headingLevel"
            :status="selectedOrder ? 'ready' : 'gone'"
            name="order"
          >
            <template #actions>
              <button type="button" class="ui-action" @click="close">{{ split ? "Close" : "Back to orders" }}</button>
            </template>
            <template #gone>
              <p class="ui-page__state-title">This order was not found.</p>
              <p>It may have been removed or the link is wrong.</p>
              <RouterLink :to="{ path: '/full/listdetail', query: route.query }" class="ui-action">Back to orders</RouterLink>
            </template>
            <UiPageBlock v-if="selectedOrder" title="Summary">
              <UiRecordFacts :record="record" :row="selectedOrder" :fields="['id', 'customer', 'status', 'total']" />
              <p>{{ selectedOrder.note }}</p>
            </UiPageBlock>
          </UiPageDetail>
        </template>
        <template #empty>
          <UiPageBlock title="No order selected">
            <p>Select an order from the list to inspect it.</p>
          </UiPageBlock>
        </template>
      </UiListDetail>
    </div>
  </UiAppShell>
</template>
