<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useDisplay, useTheme } from "vuetify";

import { RouteAnnouncer } from "@evocaslab/ui";
import { pages } from "../registry";
import { filterPages } from "../search";

const buildLabel = `v${__BUILD_VERSION__} (${__BUILD_COMMIT__.slice(0, 7)}${__BUILD_DIRTY__ ? "-dirty" : ""})`;
const route = useRoute();
const theme = useTheme();
const { mdAndUp } = useDisplay();
const drawer = ref(false);
const dark = ref(false);
const filter = ref("");
const listed = computed(() => filterPages(pages, filter.value));
watch(dark, (on) => (theme.change(on ? "dark" : "light")));
const title = computed(() => (typeof route.meta.title === "string" ? `${route.meta.title} - @evocaslab/ui` : ""));
watch(title, (value) => {
  if (value !== "") document.title = value;
});
</script>

<template>
  <v-app>
    <RouteAnnouncer :path="route.path" :title="title" />
    <v-navigation-drawer v-model="drawer" :permanent="mdAndUp">
      <v-list-item title="@evocaslab/ui" subtitle="Component demo" />
      <v-text-field
        v-model="filter"
        type="search"
        label="Filter components"
        density="compact"
        hide-details
        clearable
        class="px-2 mb-2"
      />
      <v-list nav aria-label="Components">
        <v-list-item to="/" exact title="All components" prepend-icon="mdi-view-grid-outline" />
        <v-list-item
          v-for="page in listed"
          :key="page.slug"
          :to="`/${page.slug}`"
          :title="page.title"
          :active="route.path === `/${page.slug}`"
        />
        <v-list-item v-if="listed.length === 0" title="No match" disabled />
      </v-list>
      <template #append>
        <p class="pa-3 text-body-small build-stamp">{{ buildLabel }}</p>
      </template>
    </v-navigation-drawer>
    <v-app-bar flat border>
      <v-app-bar-nav-icon v-if="!mdAndUp" aria-label="Open the component list" @click="drawer = !drawer" />
      <v-app-bar-title v-if="mdAndUp">Shared UI library</v-app-bar-title>
      <v-spacer v-else />
      <v-btn to="/" exact variant="text" min-height="44" class="mr-2">Components</v-btn>
      <v-switch v-model="dark" label="Dark theme" hide-details density="compact" class="mr-4 flex-grow-0" />
    </v-app-bar>
    <v-main>
      <v-container><router-view /></v-container>
    </v-main>
  </v-app>
</template>

<style>
/* Plain buttons in the examples stand for the app's own: give them a visible shape in both themes. The library's own
   buttons (.ui-list__btn) keep their own box: this margin once lifted them 4 px above the menus beside them. */
.v-main button:not(.v-btn):not(.ui-collapsible__trigger):not(:where(.ui-choice__button, .ui-choice__item, .ui-nav-footer__row, .ui-shell__button, .ui-shell__search, .ui-list__btn, .ui-stat, .ui-help__btn, .ui-pin-toggle)) {
  margin: 0 8px 8px 0;
  padding: 6px 12px;
  border: 1px solid currentcolor;
  border-radius: 4px;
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
</style>
