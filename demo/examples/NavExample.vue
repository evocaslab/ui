<script setup lang="ts">
import { computed, ref } from "vue";

import { activeNavId, defineNav, UiNav, UiNavDrawer, useRailMode, visibleNav } from "@evocaslab/ui";

const groups = defineNav([
  {
    id: "work",
    label: "Work",
    icon: "W",
    items: [
      { id: "home", label: "Home", to: "/", exact: true },
      { id: "lists", label: "Lists", to: "/lists", badge: 3, badgeLabel: "3 unread", activeFor: ["/archive/*"] },
      {
        id: "reports",
        label: "Reports",
        to: "/reports",
        items: [
          { id: "monthly", label: "Monthly", to: "/reports/monthly", badge: 120, badgeLabel: "120 new rows" },
          { id: "drafts", label: "Drafts", to: "/reports/drafts", badge: "new" },
          // A total that is not news: shown on its own, never added to a parent or a group.
          { id: "orders", label: "Orders", to: "/reports/orders", badge: 412, badgeLabel: "412 orders", rollUp: false },
        ],
      },
    ],
  },
  { id: "admin", label: "Admin", icon: "A", items: [{ id: "users", label: "Users", to: "/users", permission: "users:read", badge: 2 }] },
  { id: "help", label: "Help", icon: "H", items: [{ id: "guide", label: "Guide", to: "/guide" }] },
]);
const url = ref("/lists/42/edit?tab=history");
const admin = ref(false);
const drawer = ref(false);
const folded = ref(false);
// The rail mode is remembered in this browser.
const { collapsed, toggle: toggleRail } = useRailMode("demo");
const current = computed(() => activeNavId(visibleNav(groups, (p) => admin.value || p !== "users:read"), url.value));
const samples = ["/", "/lists?status=open", "/lists/42/edit?tab=history", "/archive/2020", "/reports/7", "/reports/monthly", "/users", "/guide"];
</script>

<template>
  <div role="group" aria-label="Pretend the app is at">
    <button v-for="sample in samples" :key="sample" type="button" :aria-pressed="url === sample" @click="url = sample">{{ sample }}</button>
  </div>
  <button type="button" :aria-pressed="collapsed" @click="toggleRail">Icon rail</button>
  <label><input v-model="admin" type="checkbox" /> may read users</label>
  <label><input v-model="collapsed" type="checkbox" /> icon rail</label>
  <!-- `initial-open` is read once, so the key remounts the menu; a remembered group keeps its state. -->
  <label><input v-model="folded" type="checkbox" /> start with only the current group open</label>
  <button type="button" @click="drawer = true">Open menu (phone width)</button>
  <p>Current entry: {{ current ?? "none" }}</p>
  <UiNavDrawer v-model="drawer" close-label="Close the menu">
    <UiNav
      :key="String(folded)"
      :initial-open="folded ? 'current' : 'all'"
      :groups="groups"
      :url="url"
      label="Main"
      :collapsed="collapsed"
      persist-key="demo.nav"
      :can="(p) => admin || p !== 'users:read'"
      @navigate="(item) => ((url = item.to), (drawer = false))"
    >
      <template #icon="{ item }"><span aria-hidden="true">{{ item.icon ?? item.label.slice(0, 1) }}</span></template>
      <template #group-icon="{ group }"><span aria-hidden="true">{{ group.icon }}</span></template>
    </UiNav>
  </UiNavDrawer>
</template>
