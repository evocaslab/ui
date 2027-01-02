<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from "vue";
import { useRoute } from "vue-router";
import { useDisplay, useTheme as useVuetifyTheme } from "vuetify";

import { RouteAnnouncer, UiBrand, UiCollapsible, UiExternalLink, UiThemeSwitch, UiTooltip, useTheme } from "@evocaslab/ui";
import mark from "../../brand/generated/favicon.svg?url";
import { pages } from "../registry";
import { filterPages, groupPages } from "../search";
import { guides, REPO_URL, THEME_KEY } from "../site";

const buildLabel = `v${__BUILD_VERSION__} (${__BUILD_COMMIT__.slice(0, 7)}${__BUILD_DIRTY__ ? "-dirty" : ""})`;
const route = useRoute();
const { mdAndUp } = useDisplay();
const drawer = ref(false);
const filter = ref("");
const filterField = useTemplateRef<{ focus: () => void }>("filterField");
const listed = computed(() => filterPages(pages, filter.value));
const groups = computed(() => groupPages(listed.value));
const currentGroup = computed(() => pages.find((page) => route.path === `/${page.slug}`)?.group);

// The library's own theme state (light, dark or the system's, remembered per browser) drives Vuetify's theme. Its own
// storage key, apart from the theme page's example ("demo.theme") and from an app's default key.
const theme = useTheme({ storageKey: THEME_KEY });
const vuetifyTheme = useVuetifyTheme();
watch(theme.resolved, (resolved) => vuetifyTheme.change(resolved), { immediate: true });

const title = computed(() => (typeof route.meta.title === "string" ? `${route.meta.title} - @evocaslab/ui` : ""));
watch(title, (value) => {
  if (value !== "") document.title = value;
});

/** `/` outside a field jumps to the component filter (HQ practices/keyboard.md), opening the drawer on a phone. */
function onKey(event: KeyboardEvent): void {
  // A component that used the key (a list's "/", the command palette's) has already called preventDefault.
  if (event.defaultPrevented || event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
  const target = event.target;
  if (target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea, select") !== null)) return;
  event.preventDefault();
  drawer.value = true;
  void nextTick(() => filterField.value?.focus());
}
function skipToContent(): void {
  document.getElementById("main-content")?.focus();
}
onMounted(() => window.addEventListener("keydown", onKey));
onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
</script>

<template>
  <v-app>
    <!-- The hash is the router's: the link moves focus itself instead of navigating to "#main-content". -->
    <a v-if="!route.meta.bare" class="skip-link" href="#main-content" @click.prevent="skipToContent">Skip to content</a>
    <RouteAnnouncer :path="route.path" :title="title" />
    <!-- A full page (demo/full/) is a whole app screen with its own shell: no demo frame around it. -->
    <router-view v-if="route.meta.bare" />
    <v-navigation-drawer
      v-if="!route.meta.bare" :model-value="mdAndUp || drawer" :permanent="mdAndUp" @update:model-value="drawer = $event">
      <!-- The padding is outside the link: the drawer's corner stays dead space, not a way home. -->
      <div class="px-4 py-2">
        <RouterLink to="/" class="drawer-brand">
          <UiBrand name="@evocaslab/ui" tagline="Component demo" stacked><template #logo><img :src="mark" alt="" /></template></UiBrand>
        </RouterLink>
      </div>
      <v-text-field
        ref="filterField"
        v-model="filter"
        type="search"
        label="Filter components"
        hint="Press / to jump here"
        persistent-hint
        density="compact"
        clearable
        aria-keyshortcuts="/"
        class="px-2 mb-2"
      />
      <v-list nav role="group" aria-label="Components">
        <v-list-item to="/" exact title="All components" prepend-icon="mdi-view-grid-outline" />
        <v-list-item
          v-for="guide in guides"
          :key="guide.slug"
          :to="`/${guide.slug}`"
          :title="guide.title"
          prepend-icon="mdi-book-open-outline"
        />
        <v-list-item v-if="listed.length === 0" title="No match" disabled />
      </v-list>
      <!-- One collapsible per group; the current page's group is open, and a search opens every group it matches. -->
      <nav aria-label="Component groups" class="px-2">
        <UiCollapsible
          v-for="entry in groups"
          :key="entry.group"
          variant="link"
          :heading-level="2"
          :reveal="filter.trim() !== '' || entry.group === currentGroup"
          class="drawer-group"
        >
          <template #title>{{ entry.group }} ({{ entry.pages.length }})</template>
          <v-list nav role="group" density="compact" :aria-label="entry.group">
            <v-list-item
              v-for="page in entry.pages"
              :key="page.slug"
              :to="`/${page.slug}`"
              :title="page.title"
              :active="route.path === `/${page.slug}`"
            />
          </v-list>
        </UiCollapsible>
      </nav>
      <template #append>
        <ul class="pa-3 drawer-links">
          <li><UiExternalLink :href="REPO_URL">Source on GitHub</UiExternalLink></li>
        </ul>
        <p class="px-3 pb-3 text-body-small build-stamp">{{ buildLabel }}</p>
      </template>
    </v-navigation-drawer>
    <v-app-bar v-if="!route.meta.bare" flat border class="site-bar">
      <v-app-bar-nav-icon v-if="!mdAndUp" aria-label="Open the component list" @click="drawer = !drawer" />
      <v-app-bar-title v-if="mdAndUp">Shared UI library</v-app-bar-title>
      <v-spacer v-else />
      <v-btn to="/" exact variant="text" min-height="44" class="mr-1">Components</v-btn>
      <UiThemeSwitch v-model="theme.preference.value" class="mr-1" @update:model-value="theme.setPreference" />
      <UiTooltip text="evocaslab/ui on GitHub" class="mr-2">
        <v-btn
          :href="REPO_URL"
          target="_blank"
          rel="noopener noreferrer"
          icon="mdi-github"
          variant="text"
          aria-label="evocaslab/ui on GitHub (opens in a new tab)"
        />
      </UiTooltip>
    </v-app-bar>
    <v-main v-if="!route.meta.bare">
      <v-container id="main-content" tabindex="-1"><router-view /></v-container>
    </v-main>
  </v-app>
</template>

<style>
/* The kit's fonts in Vuetify's own type, its link colour on plain links, and one quiet card border. */
:root {
  --v-font-body: var(--ui-font-body);
  --v-font-heading: var(--ui-font-display);
}
:where(a) {
  color: var(--ui-primary-text);
}
.v-card--variant-outlined {
  border-color: var(--ui-card-border);
}
/* Plain buttons in the examples stand for the app's own: give them a visible shape in both themes. Every button with a
   library class (`ui-…`) keeps its own box: naming them one by one left about forty of them with this margin, padding
   and border. Plain buttons in a library row keep theirs too. The copy button of a code sample (.code-block) is the
   site's, not an example's. The brand list screen has no example buttons: it shows the library's own look. */
.v-main button:not(.v-btn):not([class^="ui-"]):not(:where([class*=" ui-"], .ui-list__chip > button, .ui-field-row > button, .ui-collapsible__actions > button, .code-block *, [data-testid="brand-list"] *)) {
  margin: 0 8px 8px 0;
  padding: 6px 12px;
  border: 1px solid currentcolor;
  border-radius: 4px;
}
/* The examples' own text inputs, as tall as the plain buttons beside them (24px line + padding + border). A class, not an
   element selector: many of the library's inputs have no class of their own. */
.v-main input.demo-input {
  box-sizing: border-box;
  height: 38px;
  margin: 0 8px 8px 0;
  padding: 6px 12px;
  border: 1px solid currentcolor;
  border-radius: 4px;
}
/* A long line an example prints (the theme's head script) wraps inside its frame. */
.example-frame pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
/* Vuetify's default medium emphasis (0.6) puts field labels and hints under 4.5:1; the demo passes axe contrast. */
:root .v-theme--light,
:root .v-theme--dark {
  --v-medium-emphasis-opacity: 0.8;
  --ui-field-error: rgb(var(--v-theme-error));
}
/* Vuetify's subtitle grey is 4.3:1 on white; the demo shell should pass contrast too. */
.v-list-item-subtitle {
  opacity: 1 !important;
  color: rgb(var(--v-theme-on-surface), 0.75) !important;
}
/* Long identifiers in running text wrap instead of widening the page on a phone (code blocks scroll on their own). */
.v-main :not(pre) > code,
.v-main h1 {
  overflow-wrap: anywhere;
}
.v-main button:disabled {
  opacity: 0.5;
}
/* The example card (Vuetify's `z-index: 0`) is a stacking context, so the shell's open drawer (z-index 1100) stayed
   under the demo's app bar (1004). An app has no such card around the shell; only the demo frame needs this. */
.v-card:has(.ui-shell--open) {
  z-index: auto;
}
/* Hidden until focused: the first Tab stop jumps past the drawer's 70 links. */
.skip-link {
  position: fixed;
  top: 8px;
  left: 8px;
  z-index: 2000;
  padding: 10px 16px;
  border-radius: 4px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  transform: translateY(-200%);
}
.skip-link:focus {
  transform: none;
}
/* The section a deep link (`#/<slug>#keyboard`) scrolls to stays clear of the fixed app bar. */
.v-main [id] {
  scroll-margin-top: 72px;
}
/* Vuetify's toolbar clips its content: the theme menu opened below the bar was cut off, and focusing its item
   scrolled the bar's content up out of sight (e2e/site-header.spec.ts). */
.site-bar,
.site-bar .v-toolbar__content {
  overflow: visible;
}
.drawer-brand {
  display: flex;
  color: inherit;
  text-decoration: none;
}
.drawer-group {
  margin-bottom: 4px;
}
.drawer-links {
  margin: 0;
  list-style: none;
}
.drawer-links li {
  min-height: 24px;
}
</style>
