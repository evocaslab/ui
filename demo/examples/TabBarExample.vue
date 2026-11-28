<script setup lang="ts">
import { ref } from "vue";

import { UiTabBar } from "@evocaslab/ui";
import type { TabBarItem } from "@evocaslab/ui";

const items: TabBarItem[] = [
  { id: "home", label: "Home", to: "/" },
  { id: "pantry", label: "Pantry", to: "/pantry", badge: 2, badgeLabel: "2 running low" },
  { id: "tasks", label: "Tasks", to: "/tasks" },
  { id: "more", label: "More", to: "/more" },
];
const active = ref("home");
const log = ref("Nothing happened.");
</script>

<template>
  <!-- In an app, put it in the `tabbar` slot of UiAppShell: it shows below the shell's breakpoint. -->
  <div style="max-width: 24rem; border: 1px solid currentColor; padding-top: 1.5rem">
    <UiTabBar :items="items" :active="active" label="Main" :action="{ label: 'Add to this page' }" @navigate="(item) => ((active = item.id), (log = `went to ${item.to}`))" @action="log = 'add pressed'">
      <template #icon="{ item }"><span aria-hidden="true">{{ item.label.slice(0, 1) }}</span></template>
    </UiTabBar>
  </div>
  <p>{{ log }}</p>
</template>
