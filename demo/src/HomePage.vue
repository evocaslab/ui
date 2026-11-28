<script setup lang="ts">
import { computed, ref } from "vue";

import { pages } from "../registry";
import { filterPages } from "../search";

const query = ref("");
const shown = computed(() => filterPages(pages, query.value));
</script>

<template>
  <h1 class="text-headline-large mb-2">@evocaslab/ui</h1>
  <p class="mb-4">
    Shared Vue components and helpers: {{ pages.length }} pages, each with a live example, usage, keyboard and
    accessibility notes.
  </p>

  <v-text-field
    v-model="query"
    type="search"
    label="Search components"
    hint="Title, name, summary or export"
    persistent-hint
    clearable
    prepend-inner-icon="mdi-magnify"
    class="mb-4"
  />
  <p class="mb-2" role="status">{{ shown.length }} of {{ pages.length }} pages</p>

  <p v-if="shown.length === 0" class="mb-4">No page matches "{{ query }}". Clear the search to see all pages.</p>
  <ul v-else class="grid" aria-label="Pages">
    <li v-for="page in shown" :key="page.slug">
      <v-card variant="outlined" class="card" :to="`/${page.slug}`" :title="page.title" :subtitle="page.summary" />
    </li>
  </ul>
</template>

<style scoped>
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
  gap: 12px;
  padding: 0;
  list-style: none;
}
.card {
  height: 100%;
  min-height: 44px;
}
/* Vuetify clamps the title and subtitle to one line; the summary is the point of the card. */
.card :deep(.v-card-item__content),
.card :deep(.v-card-subtitle),
.card :deep(.v-card-title) {
  white-space: normal;
  overflow: visible;
  text-overflow: clip;
}
.card :deep(.v-card-subtitle) {
  opacity: 1;
  color: rgb(var(--v-theme-on-surface), 0.75);
}
</style>
