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
const menu = ref<MenuMode>("expanded");
const inMenu = ref(false);
</script>

<template>
  <!-- The menu mode: the foot control switches expanded and rail; hidden is the app's choice (a shortcut or a setting). -->
  <label style="display: inline-flex; gap: 0.5rem; align-items: center; margin-bottom: 0.5rem">
    Menu mode
    <select v-model="menu" style="min-height: 44px; padding: 0 0.5rem; border: 1px solid currentColor; border-radius: 4px; color: inherit; background: none">
      <option value="expanded">Expanded</option>
      <option value="rail">Icon rail</option>
      <option value="hidden">Hidden</option>
    </select>
  </label>
  <label style="display: inline-flex; gap: 0.5rem; align-items: center; margin: 0 0 0.5rem 1rem; min-height: 44px">
    <input v-model="inMenu" type="checkbox" /> User block in the menu foot (desktop)
  </label>
  <!-- The frame is the shell at a fixed height; an app lets it fill the window. -->
  <div class="shell-frame" style="--ui-shell-h: 30rem; height: 30rem; overflow: auto; border: 1px solid currentColor">
    <UiAppShell v-model:menu="menu" :user-placement="inMenu ? 'menu' : 'bar'" embedded main-id="demo-shell-main" :title="titles[url]" :path="url" :version="version" search search-keys="Ctrl K" @about="about = true" @search="log = 'search opened'">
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
