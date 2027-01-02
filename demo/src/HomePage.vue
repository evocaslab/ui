<script setup lang="ts">
import { computed, ref } from "vue";

import mark from "../../brand/generated/favicon.svg?url";
import { pages } from "../registry";
import { filterGuides, filterPages, groupPages } from "../search";
import { DOCS_ROOT_URL, features, guides } from "../site";
import CodeBlock from "./CodeBlock.vue";
import { fullPages } from "./fullPages";
import ReadyBlocks from "./ReadyBlocks.vue";

// The install line pins the tag of the build the reader is looking at (as the Getting started page does).
const install = `pnpm add github:evocaslab/ui#v${__BUILD_VERSION__}`;
const docsRoot = DOCS_ROOT_URL;

const query = ref("");
const shown = computed(() => filterPages(pages, query.value));
const shownGuides = computed(() => filterGuides(guides, query.value));
const groups = computed(() => groupPages(shown.value));
</script>

<template>
  <header class="hero mb-8">
    <img :src="mark" alt="" class="hero__mark" />
    <div>
      <h1 class="text-headline-large">@evocaslab/ui</h1>
      <p class="hero__lead">
        Ready Vue blocks for apps: an app shell, lists, forms and dialogs that work by keyboard and touch, with icons and
        your brand from the box.
      </p>
      <p class="hero__links">
        <RouterLink to="/getting-started" class="cta cta--primary">Getting started</RouterLink>
        <RouterLink to="/brand-kits" class="cta">Use your brand</RouterLink>
        <a :href="docsRoot" class="link">All evocaslab docs</a>
      </p>
    </div>
  </header>

  <!-- Above the blocks: the install command is part of a phone's first screen. -->
  <section class="mb-8" aria-labelledby="install-heading">
    <h2 id="install-heading" class="text-title-large mb-2">Install</h2>
    <CodeBlock :code="install" label="install command" />
  </section>

  <section class="mb-8" aria-labelledby="blocks-heading">
    <h2 id="blocks-heading" class="text-title-large mb-3">Ready blocks</h2>
    <ReadyBlocks />
  </section>

  <section class="mb-8" aria-labelledby="full-heading">
    <h2 id="full-heading" class="text-title-large mb-2">Full pages</h2>
    <ul class="links">
      <li v-for="full in fullPages" :key="full.slug">
        <RouterLink :to="`/full/${full.slug}`" class="link">{{ full.title }}</RouterLink>
      </li>
    </ul>
  </section>

  <section class="mb-8" aria-labelledby="features-heading">
    <h2 id="features-heading" class="text-title-large mb-2">What it gives an app</h2>
    <ul class="grid" aria-label="Features">
      <li v-for="feature in features" :key="feature.title">
        <v-card variant="outlined" class="card feature pa-4">
          <h3 class="card-title">{{ feature.title }}</h3>
          <p class="card-text">{{ feature.summary }}</p>
          <ul class="links">
            <li v-for="link in feature.links" :key="link.slug">
              <RouterLink :to="`/${link.slug}`" class="link">{{ link.label }}</RouterLink>
            </li>
          </ul>
        </v-card>
      </li>
    </ul>
  </section>

  <h2 class="text-title-large mb-2">All {{ pages.length }} pages</h2>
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
  <section v-for="(entry, at) in groups" :key="entry.group" class="group" :aria-labelledby="`group-${at}`">
    <h3 :id="`group-${at}`" class="group__title">{{ entry.group }}</h3>
    <ul class="grid" data-testid="pages" :aria-label="`${entry.group} pages`">
      <li v-for="page in entry.pages" :key="page.slug">
        <v-card variant="outlined" class="card" :to="`/${page.slug}`" :title="page.title" :subtitle="page.summary" />
      </li>
    </ul>
  </section>
</template>

<style scoped>
.hero {
  display: flex;
  flex-wrap: wrap;
  gap: 1.25rem;
  align-items: flex-start;
}
.hero > div {
  flex: 1;
  min-width: min(100%, 18rem);
}
.hero h1 {
  margin: 0;
}
.hero__mark {
  width: 4.5rem;
  height: 4.5rem;
}
.hero__lead {
  max-width: 60ch;
  margin-block: 0.25rem 0.75rem;
  font-size: 1.125rem;
}
.hero__links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
  align-items: center;
}
.cta {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 1.25rem;
  border: 1px solid currentcolor;
  border-radius: 8px;
  color: inherit;
  text-decoration: none;
}
.cta--primary {
  border-color: var(--ui-primary, rgb(var(--v-theme-on-surface)));
  background: var(--ui-primary, rgb(var(--v-theme-on-surface)));
  color: var(--ui-on-primary, rgb(var(--v-theme-surface)));
}
.group {
  margin-bottom: 1.5rem;
}
/* Below the section heading (22px), above a card's title (16px). */
.group__title {
  margin: 0 0 0.75rem;
  font-size: 1.25rem;
  font-weight: 500;
}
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
/* One rhythm inside every card: 16px around, the title, 8px, the text. */
.card :deep(.v-card-item) {
  align-items: start;
  padding: 1rem;
}
.card-title,
.card :deep(.v-card-title) {
  margin: 0 0 0.5rem;
  padding: 0;
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: normal;
  line-height: 1.4;
}
.card-text,
.card :deep(.v-card-subtitle) {
  margin: 0 0 0.5rem;
  padding: 0;
  font-size: 0.875rem;
  letter-spacing: normal;
  line-height: 1.5;
}
.card :deep(.v-card-subtitle) {
  margin-bottom: 0;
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
  .card:not(.feature) :deep(.v-card-title) {
    margin-bottom: 0;
  }
}
.card :deep(.v-card-subtitle) {
  opacity: 1;
  color: rgb(var(--v-theme-on-surface), 0.75);
}
</style>
