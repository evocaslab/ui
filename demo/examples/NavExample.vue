<script setup lang="ts">
import { computed, ref } from "vue";

import { activeNavId, defineNav, UiNav, UiNavDrawer, useRailMode, visibleNav } from "@evocaslab/ui";

// SVG paths on a 24 by 24 grid; an app takes them from `@mdi/js`.
const icon = {
  work: "M3 7h18v13H3zm6-4h6v3H9z",
  home: "M12 3 2 12h3v9h5v-6h4v6h5v-9h3z",
  lists: "M3 5h3v3H3zm5 0h13v3H8zm-5 6h3v3H3zm5 0h13v3H8zm-5 6h3v3H3zm5 0h13v3H8z",
  reports: "M4 12h4v9H4zm6-9h4v18h-4zm6 5h4v13h-4z",
  admin: "M12 2 4 5v7c0 5 3 8 8 10 5-2 8-5 8-10V5z",
  users: "M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 10c5 0 8 3 8 6H4c0-3 3-6 8-6z",
  help: "M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1 14v2h2v-2zm1-10a4 4 0 0 0-4 4h2a2 2 0 1 1 4 0c0 2-3 2-3 5h2c0-2 3-3 3-5a4 4 0 0 0-4-4z",
  guide: "M4 3h16v18H4zm3 4v2h10V7zm0 4v2h10v-2z",
};

const groups = defineNav([
  {
    id: "work",
    label: "Work",
    icon: icon.work,
    color: "blue",
    items: [
      { id: "home", label: "Home", to: "/", exact: true, icon: icon.home },
      { id: "lists", label: "Lists", to: "/lists", icon: icon.lists, badge: 3, badgeLabel: "3 unread", activeFor: ["/archive/*"] },
      {
        id: "reports",
        label: "Reports",
        to: "/reports",
        icon: icon.reports,
        items: [
          { id: "monthly", label: "Monthly", to: "/reports/monthly", badge: 120, badgeLabel: "120 new rows" },
          { id: "drafts", label: "Drafts", to: "/reports/drafts", badge: "new" },
          // A total that is not news: shown on its own, never added to a parent or a group.
          { id: "orders", label: "Orders", to: "/reports/orders", badge: 412, badgeLabel: "412 orders", rollUp: false },
        ],
      },
    ],
  },
  { id: "admin", label: "Admin", icon: icon.admin, color: "violet", items: [{ id: "users", label: "Users", to: "/users", icon: icon.users, permission: "users:read", badge: 2 }] },
  { id: "help", label: "Help", icon: icon.help, color: "teal", items: [{ id: "guide", label: "Guide", to: "/guide", icon: icon.guide }] },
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
    />
  </UiNavDrawer>
</template>
