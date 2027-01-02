<script setup lang="ts">
import { ref, useTemplateRef } from "vue";

import { UiSplit, useRoom } from "@evocaslab/ui/layouts";

// With room for one pane only, the app says which: here a choice opens the item and a button goes back.
const orders = ["Garden chairs", "Desk lamps", "Tea crates"];
const chosen = ref("Garden chairs");
const show = ref<"main" | "side">("main");
const open = (order: string): void => {
  chosen.value = order;
  show.value = "side";
};

const box = useTemplateRef<HTMLElement>("box");
const width = useRoom(box);
</script>

<template>
  <div ref="box">
    <p>This box is {{ width ?? "…" }} px wide; two panes need 524 px here.</p>
    <UiSplit :main-min="200" :side-min="300" :show="show" persist-key="demo.split">
      <template #main>
        <h3>Orders</h3>
        <div style="display: grid; justify-items: start; gap: 0.5rem">
          <button v-for="order in orders" :key="order" type="button" :aria-pressed="order === chosen" @click="open(order)">
            {{ order }}
          </button>
        </div>
      </template>
      <template #side="{ split }">
        <h3>{{ chosen }}</h3>
        <button v-if="!split" type="button" @click="show = 'main'">Back to the orders</button>
        <p>An invented order of a demo shop.</p>
      </template>
    </UiSplit>
  </div>
</template>
