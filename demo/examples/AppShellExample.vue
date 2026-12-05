<script setup lang="ts">
import { ref } from "vue";

import { defineNav, UiAboutDialog, UiAppShell, UiBrand, UiNav, UiNavFooter, UiUserMenu } from "@evocaslab/ui";
import type { MenuMode, ThemePreference } from "@evocaslab/ui";

const groups = defineNav([
  {
    id: "work",
    label: "Work",
    items: [
      { id: "home", label: "Home", to: "/", exact: true },
      { id: "lists", label: "Lists", to: "/lists", badge: 3, badgeLabel: "3 unread" },
      { id: "reports", label: "Reports", to: "/reports" },
    ],
  },
]);
const url = ref("/lists");
const titles: Record<string, string> = { "/": "Home", "/lists": "Lists", "/reports": "Reports" };
const theme = ref<ThemePreference>("system");
const about = ref(false);
const log = ref("Nothing happened.");
const version = { version: "0.1.0", build: "37fcda006f39", date: "2026-11-22" };
const inMenu = ref(false);
const side = ref<"start" | "end">("start");
const mode = ref<MenuMode | undefined>(undefined);
</script>

<template>
  <!-- The menu mode is chosen at the foot of the menu (full, compact, hover, hidden) and remembered in this browser; `[` switches the last two. -->
  <label style="display: inline-flex; gap: 0.5rem; align-items: center; margin: 0 0 0.5rem 1rem; min-height: 44px">
    <input v-model="inMenu" type="checkbox" /> User block in the menu foot (desktop)
  </label>
  <!-- The switcher: every side and menu mode of the wide layout. The bands follow the window width (320 to 1280 px). -->
  <div role="group" aria-label="Shell layout" style="display: inline-flex; gap: 0.75rem; align-items: center; margin: 0 0 0.5rem 1rem">
    <label style="display: inline-flex; gap: 0.25rem; align-items: center; min-height: 44px">
      Side
      <select v-model="side" data-testid="demo-shell-side"><option value="start">start</option><option value="end">end</option></select>
    </label>
    <label style="display: inline-flex; gap: 0.25rem; align-items: center; min-height: 44px">
      Menu
      <select v-model="mode" data-testid="demo-shell-mode">
        <option :value="undefined">saved</option><option value="full">full</option><option value="compact">compact</option><option value="hover">hover</option><option value="hidden">hidden</option>
      </select>
    </label>
  </div>
  <!-- The frame is the shell at a fixed height; an app lets it fill the window. -->
  <div class="shell-frame" style="--ui-shell-h: 30rem; height: 30rem; overflow: auto; border: 1px solid currentColor">
    <UiAppShell v-model:menu="mode" :side="side" :user-placement="inMenu ? 'menu' : 'bar'"embedded main-id="demo-shell-main" :title="titles[url]" :path="url" :version="version" search search-keys="Ctrl K" @about="about = true" @search="log = 'search opened'">
      <template #brand="{ variant }">
        <UiBrand name="Demo app" :collapsed="variant === 'mark'">
          <template #logo><svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="8" fill="currentColor" /></svg></template>
        </UiBrand>
      </template>
      <template #nav="{ collapsed }">
        <UiNav :groups="groups" :url="url" label="Main" :collapsed="collapsed" @navigate="(item) => (url = item.to)">
          <template #icon="{ item }"><span aria-hidden="true">{{ item.label.slice(0, 1) }}</span></template>
        </UiNav>
      </template>
      <template #actions><button type="button" class="ui-btn" @click="log = 'new item'">New item</button></template>
      <template #status><span role="status">Synced</span></template>
      <template #user="{ placement, collapsed }">
        <UiUserMenu v-model:theme="theme" name="Alex Example" role="Editor" email="alex@example.com" :placement="placement" :compact="collapsed" @sign-out="log = 'signed out'" />
      </template>
      <p>Page content for {{ titles[url] }}. {{ log }}</p>
    </UiAppShell>
  </div>
  <!-- The foot on its own, for an app with its own frame: the same rows, in the full menu and in the icon rail. -->
  <div style="display: flex; gap: 1rem; margin-top: 1rem">
    <div style="width: 14.5rem; border: 1px solid currentColor"><UiNavFooter :version="version" @about="about = true" /></div>
    <div style="width: 4.25rem; border: 1px solid currentColor"><UiNavFooter :version="version" collapsed @about="about = true" /></div>
  </div>
  <UiAboutDialog v-model="about" :page="version" />
</template>
