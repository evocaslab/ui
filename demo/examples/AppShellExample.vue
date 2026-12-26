<script setup lang="ts">
import { ref } from "vue";

import { builtinCommands, createRecents, defineNav, navTabs, UiAboutDialog, UiAppShell, UiBrand, UiCommandPalette, UiNav, UiNavFooter, UiUserMenu, useCommandPaletteKeys, useShellText } from "@evocaslab/ui";
import type { MenuMode, ThemePreference } from "@evocaslab/ui";

const groups = defineNav([
  {
    id: "work",
    label: "Work",
    items: [
      { id: "home", label: "Home", to: "/", exact: true, tabbar: true },
      { id: "lists", label: "Lists", to: "/lists", badge: 3, badgeLabel: "3 unread", tabbar: true },
      { id: "reports", label: "Reports", to: "/reports", tabbar: true },
    ],
  },
]);
const tabs = navTabs(groups);
// The switchers: the menu mode and the side are props here; the band follows the window width (phone under 600 px,
// tablet 600 to 1023, desktop from 1024), so resize the window to see the three.
// With "start" here the user may also choose the side in the menu foot (`sides`).
// "" leaves the shell uncontrolled (the mode chosen in the menu foot, remembered in this browser); a name controls it.
const mode = ref<MenuMode | "">("");
const side = ref<"start" | "end">("start");
const modes: readonly MenuMode[] = ["full", "compact", "hover", "hidden"];
const url = ref("/lists");
const titles: Record<string, string> = { "/": "Home", "/lists": "Lists", "/reports": "Reports" };
const theme = ref<ThemePreference>("system");
const about = ref(false);
const palette = ref(false);
const text = useShellText();
useCommandPaletteKeys(palette);
const recents = createRecents({ storageKey: "ui-demo-shell-palette-recents" });
const log = ref("Nothing happened.");
const version = { version: "0.1.0", build: "37fcda006f39", date: "2026-11-22" };
const inMenu = ref(false);
const commands = builtinCommands({
  text,
  nav: groups,
  go: (to) => {
    url.value = to;
    log.value = `go to ${to}`;
  },
  openAbout: () => (about.value = true),
});
</script>

<template>
  <!-- The menu mode is chosen at the foot of the menu (full, compact, hover, hidden) and remembered in this browser; `[` switches the last two. -->
  <label style="display: inline-flex; gap: 0.5rem; align-items: center; margin: 0 0 0.5rem 1rem; min-height: 44px">
    <input v-model="inMenu" type="checkbox" /> User block in the menu foot (desktop)
  </label>
  <div style="display: flex; flex-wrap: wrap; gap: 0.5rem 1.5rem; margin: 0 0 0.5rem 1rem">
    <label style="display: inline-flex; gap: 0.5rem; align-items: center; min-height: 44px">
      Menu mode (desktop)
      <select v-model="mode" data-testid="demo-mode" style="min-height: 44px">
        <option value="">remembered</option>
        <option v-for="entry in modes" :key="entry" :value="entry">{{ entry }}</option>
      </select>
    </label>
    <label style="display: inline-flex; gap: 0.5rem; align-items: center; min-height: 44px">
      Side
      <select v-model="side" data-testid="demo-side" style="min-height: 44px">
        <option value="start">start</option>
        <option value="end">end</option>
      </select>
    </label>
  </div>
  <!-- The frame is the shell at a fixed height; an app lets it fill the window. -->
  <div class="shell-frame" style="--ui-shell-h: 30rem; height: 30rem; overflow: auto; border: 1px solid currentColor">
    <UiAppShell :menu="mode === '' ? undefined : mode" :side="side" :sides="side === 'start' ? ['start', 'end'] : undefined" :tabs="tabs" :tab-active="url === '/' ? 'home' : url.slice(1)" :user-placement="inMenu ? 'menu' : 'bar'" embedded main-id="demo-shell-main" :title="titles[url]" :path="url" :version="version" search search-keys="Ctrl K" @about="about = true" @search="palette = true" @navigate="(item) => (url = item.to)">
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
  <UiCommandPalette v-model="palette" :commands="commands" :recents="recents" />
  <UiAboutDialog v-model="about" :page="version" />
</template>
