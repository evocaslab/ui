<script setup lang="ts">
import { computed, ref } from "vue";

import { activeNavId, defineNav, UiNav, UiNavDrawer, useRailMode, visibleNav } from "@evocaslab/ui";

const groups = defineNav([
  {
    id: "work",
    label: "Work",
    items: [
      { id: "home", label: "Home", to: "/", exact: true },
      { id: "lists", label: "Lists", to: "/lists", badge: 3, badgeLabel: "3 unread", activeFor: ["/archive/*"] },
      { id: "reports", label: "Reports", to: "/reports" },
    ],
  },
  { id: "admin", label: "Admin", items: [{ id: "users", label: "Users", to: "/users", permission: "users:read" }] },
]);
const url = ref("/lists/42/edit?tab=history");
const admin = ref(false);
const drawer = ref(false);
// The rail mode is remembered in this browser.
const { collapsed, toggle: toggleRail } = useRailMode("demo");
const current = computed(() => activeNavId(visibleNav(groups, (p) => admin.value || p !== "users:read"), url.value));
const samples = ["/", "/lists?status=open", "/lists/42/edit?tab=history", "/archive/2020", "/reports/7", "/users"];
</script>

<template>
  <div role="group" aria-label="Pretend the app is at">
    <button v-for="sample in samples" :key="sample" type="button" :aria-pressed="url === sample" @click="url = sample">{{ sample }}</button>
  </div>
  <button type="button" :aria-pressed="collapsed" @click="toggleRail">Icon rail</button>
  <label><input v-model="admin" type="checkbox" /> may read users</label>
  <label><input v-model="collapsed" type="checkbox" /> icon rail</label>
  <button type="button" @click="drawer = true">Open menu (phone width)</button>
  <p>Current entry: {{ current ?? "none" }}</p>
  <UiNavDrawer v-model="drawer" close-label="Close the menu">
    <UiNav
      :groups="groups"
      :url="url"
      label="Main"
      :collapsed="collapsed"
      persist-key="demo.nav"
      :can="(p) => admin || p !== 'users:read'"
      @navigate="(item) => ((url = item.to), (drawer = false))"
    >
      <template #icon="{ item }"><span aria-hidden="true">{{ item.label.slice(0, 1) }}</span></template>
    </UiNav>
  </UiNavDrawer>
</template>
