<script setup lang="ts">
// A whole list-and-detail page: one address per item (`/full/listdetail/:id`), two views on a phone and two panes on a
// wide screen, with one Back returning to the list. Invented data.
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { defineNav, navTabs, UiAppShell, UiBrand, UiNav, UiPageBlock, UiPageDetail, UiPageHeader, UiTabBar } from "@evocaslab/ui";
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
const orders: Order[] = Array.from({ length: 12 }, (_, at) => ({
  id: String(1001 + at),
  title: `${goods[at % goods.length] ?? ""}, order ${String(1001 + at)}`,
  customer: customers[at % customers.length] ?? "",
  status: statuses[at % statuses.length] ?? "",
  total: `${String(45 + at * 15)}.00 EUR`,
  note: "An invented order of a demo shop.",
}));

const route = useRoute();
const router = useRouter();

const selectedId = computed(() => {
  const raw = route.params.id;
  return typeof raw === "string" && raw !== "" ? raw : undefined;
});

const selectedOrder = computed(() => orders.find((order) => order.id === selectedId.value));

function onOpen(id: string, { replace }: { replace: boolean }): void {
  const target = { path: `/full/listdetail/${id}`, query: route.query };
  if (replace) void router.replace(target);
  else void router.push(target);
}

function onClose({ back }: { back: boolean }): void {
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
      <UiListDetail :item-id="selectedId" persist-key="demo.listdetail" detail-label="Order details" @open="onOpen" @close="onClose">
        <template #list="{ open, itemId }">
          <UiPageHeader title="Orders" subtitle="Choose an order to open it." />
          <ul class="ui-page__rows" style="margin-block-start: 1rem" data-testid="order-list">
            <li v-for="order in orders" :key="order.id">
              <button
                type="button"
                class="ui-page__row"
                style="width: 100%; background: transparent; border: 0; font: inherit; text-align: start; cursor: pointer"
                :aria-current="order.id === itemId ? 'true' : undefined"
                @click="open(order.id)"
              >
                <span class="ui-page__row-text">
                  <span class="ui-page__row-title">{{ order.title }}</span>
                  <span class="ui-page__row-note">{{ order.customer }}</span>
                </span>
                <span class="ui-page__row-end">{{ order.status }}</span>
              </button>
            </li>
          </ul>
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
              <dl class="ui-page__facts">
                <div>
                  <dt>Order ID</dt>
                  <dd>{{ selectedOrder.id }}</dd>
                </div>
                <div>
                  <dt>Customer</dt>
                  <dd>{{ selectedOrder.customer }}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{{ selectedOrder.status }}</dd>
                </div>
                <div>
                  <dt>Total</dt>
                  <dd>{{ selectedOrder.total }}</dd>
                </div>
              </dl>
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
