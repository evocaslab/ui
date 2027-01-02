<script setup lang="ts">
// A whole page of two panes: side by side only when both fit, and again inside a narrow box, where they never do.
// Invented data.
import { ref } from "vue";
import { useRoute } from "vue-router";
import { defineNav, UiAppShell, UiBrand, UiNav } from "@evocaslab/ui";
import { UiSplit } from "@evocaslab/ui/layouts";

const orders = ["Garden chairs", "Desk lamps", "Tea crates", "Bike racks", "Wall shelves", "Rain barrels"];
const chosen = ref("Garden chairs");
const show = ref<"main" | "side">("main");
const open = (order: string): void => {
  chosen.value = order;
  show.value = "side";
};

const groups = defineNav([
  {
    id: "main",
    label: "Demo",
    items: [
      { id: "split", label: "Two panes", to: "/full/split" },
      { id: "components", label: "Components", to: "/", exact: true },
    ],
  },
]);
const icons: Record<string, string> = { split: "mdi-view-split-vertical", components: "mdi-view-grid-outline" };
const route = useRoute();
</script>

<template>
  <UiAppShell title="Two panes" :path="route.path" persist-key="demo.full">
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
    <div class="pa-4">
      <h1 class="ui-text-title">Two panes</h1>
      <UiSplit :show="show" persist-key="demo.full" data-testid="page-split">
        <template #main>
          <h2 class="ui-text-section">Orders</h2>
          <div style="display: grid; gap: 0.5rem; justify-items: start">
            <v-btn v-for="order in orders" :key="order" variant="text" :aria-pressed="order === chosen" @click="open(order)">
              {{ order }}
            </v-btn>
          </div>
        </template>
        <template #side="{ split }">
          <h2 class="ui-text-section">{{ chosen }}</h2>
          <v-btn v-if="!split" variant="outlined" @click="show = 'main'">Back to the orders</v-btn>
          <p>An invented order of a demo shop.</p>
        </template>
      </UiSplit>

      <h2 class="ui-text-section">In a narrow box</h2>
      <div style="max-width: 500px" data-testid="narrow-box">
        <UiSplit>
          <template #main><p>The list, alone: 500 px cannot hold both panes.</p></template>
          <template #side><p>The item, not shown.</p></template>
        </UiSplit>
      </div>
    </div>
  </UiAppShell>
</template>
