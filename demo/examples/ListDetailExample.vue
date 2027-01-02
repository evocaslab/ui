<script setup lang="ts">
import { ref } from "vue";

import { UiListDetail } from "@evocaslab/ui/layouts";

const orders = [
  { id: "1001", title: "Garden chairs", note: "Four oak chairs, ready to ship." },
  { id: "1002", title: "Desk lamps", note: "Warm LED lamps, packing now." },
  { id: "1003", title: "Tea crates", note: "Two crates, awaiting courier." },
];

const selectedId = ref<string | undefined>("1001");
const lastMove = ref("Initial");

function onOpen(id: string, { replace }: { replace: boolean }): void {
  selectedId.value = id;
  lastMove.value = replace ? `replace -> ${id}` : `push -> ${id}`;
}

function onClose({ back }: { back: boolean }): void {
  selectedId.value = undefined;
  lastMove.value = back ? "close (back)" : "close (to list)";
}

const current = () => orders.find((order) => order.id === selectedId.value);
</script>

<template>
  <div>
    <p>Last route action: {{ lastMove }}</p>
    <UiListDetail :item-id="selectedId" :main-min="200" :side-min="260" persist-key="demo.listdetail.example" detail-label="Order details" @open="onOpen" @close="onClose">
      <template #list="{ open, itemId }">
        <h3>Orders</h3>
        <div style="display: grid; justify-items: start; gap: 0.5rem">
          <button v-for="order in orders" :key="order.id" type="button" :aria-current="order.id === itemId ? 'true' : undefined" @click="open(order.id)">
            {{ order.title }}
          </button>
        </div>
      </template>
      <template #detail="{ split, close }">
        <component :is="split ? 'h3' : 'h2'">{{ current()?.title ?? "Not found" }}</component>
        <p>{{ current()?.note ?? "This order was not found." }}</p>
        <button type="button" @click="close">{{ split ? "Close" : "Back to orders" }}</button>
      </template>
      <template #empty>
        <p>Select an order to view it.</p>
      </template>
    </UiListDetail>
  </div>
</template>
