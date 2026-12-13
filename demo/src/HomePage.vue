<script setup lang="ts">
import { computed, ref } from "vue";

import { pages } from "../registry";
import { filterGuides, filterPages } from "../search";
import { DOCS_ROOT_URL, features, guides } from "../site";
import CodeBlock from "./CodeBlock.vue";

// The install line pins the tag of the build the reader is looking at (as the Getting started page does).
const install = `pnpm add github:evocaslab/ui#v${__BUILD_VERSION__}`;
const docsRoot = DOCS_ROOT_URL;

const query = ref("");
const shown = computed(() => filterPages(pages, query.value));
const shownGuides = computed(() => filterGuides(guides, query.value));
</script>

<template>
  <h1 class="text-headline-large mb-2">@evocaslab/ui</h1>
  <p class="mb-2">
    Shared Vue components and helpers for evocaslab apps: an app shell, lists, forms and dialogs that work by keyboard
    and touch. {{ pages.length }} pages, each with a live example, usage, keyboard and accessibility notes.
  </p>
  <h2 id="install-heading" class="text-title-large mb-2">Install</h2>
  <CodeBlock :code="install" label="install command" />
  <p class="mb-4">
    <RouterLink to="/getting-started" class="link">Getting started</RouterLink>
    · <a :href="docsRoot" class="link">All evocaslab docs</a>
  </p>

  <section class="mb-6" aria-labelledby="features-heading">
    <h2 id="features-heading" class="text-title-large mb-2">What it gives an app</h2>
    <ul class="grid" aria-label="Features">
      <li v-for="feature in features" :key="feature.title">
        <v-card variant="outlined" class="card feature pa-4">
          <h3 class="text-body-large mb-1">{{ feature.title }}</h3>
          <p class="mb-2">{{ feature.summary }}</p>
          <ul class="links">
            <li v-for="link in feature.links" :key="link.slug">
              <RouterLink :to="`/${link.slug}`" class="link">{{ link.label }}</RouterLink>
            </li>
          </ul>
        </v-card>
      </li>
    </ul>
  </section>

  <h2 class="text-title-large mb-2">All pages</h2>
  <v-text-field
    v-model="query"
    type="search"
    label="Search components"
    hint="Title, summary, export, prop or event name, or a guide"
    persistent-hint
    clearable
    prepend-inner-icon="mdi-magnify"
    class="mb-4"
  />
  <p class="mb-2" role="status">
    {{ shown.length }} of {{ pages.length }} pages<template v-if="shownGuides.length > 0">, {{ shownGuides.length }}
      {{ shownGuides.length === 1 ? "guide" : "guides" }}</template>
  </p>

  <ul v-if="shownGuides.length > 0" class="grid mb-3" aria-label="Guides">
    <li v-for="guide in shownGuides" :key="guide.slug">
      <v-card variant="outlined" class="card" :to="`/${guide.slug}`" :title="guide.title" :subtitle="guide.summary" />
    </li>
  </ul>

  <p v-if="shown.length === 0 && shownGuides.length === 0" class="mb-4">
    No page matches "{{ query }}". Clear the search to see all pages.
  </p>
  <ul v-if="shown.length > 0" class="grid" aria-label="Pages">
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
.links {
  display: flex;
  flex-wrap: wrap;
  gap: 0 16px;
  padding: 0;
  list-style: none;
}
.link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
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
/* On a phone the page list is titles only: the summaries made the home page about 16 000 px long. */
@media (max-width: 600px) {
  .card:not(.feature) :deep(.v-card-subtitle) {
    display: none;
  }
}
.card :deep(.v-card-subtitle) {
  opacity: 1;
  color: rgb(var(--v-theme-on-surface), 0.75);
}
</style>
