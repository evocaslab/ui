<script setup lang="ts">
import { computed } from "vue";

import { pageComponents } from "../catalog";
import { pages, type DemoPage } from "../registry";
import { neighbours } from "../search";

const props = defineProps<{ page: DemoPage }>();

const components = import.meta.glob<{ default: object }>("../examples/*.vue", { eager: true });
const sources = import.meta.glob<string>("../examples/*.vue", { eager: true, query: "?raw", import: "default" });

const around = computed(() => neighbours(pages, props.page.slug));

const docs = computed(() => pageComponents(props.page));

const examples = computed(() =>
  props.page.examples.map((file) => ({
    file,
    component: components[`../examples/${file}`]?.default,
    source: sources[`../examples/${file}`] ?? "",
  })),
);
</script>

<template>
  <h1 class="text-headline-large mb-2">{{ page.title }}</h1>
  <p class="mb-2">{{ page.summary }}</p>
  <p v-if="page.exports.length > 0" class="mb-4 d-flex flex-wrap ga-2">
    Exports: <code v-for="name in page.exports" :key="name">{{ name }}</code>
  </p>

  <section v-for="example in examples" :key="example.file" class="mb-6" :aria-label="`Example ${example.file}`">
    <h2 class="text-title-large mb-2">Live example</h2>
    <v-card variant="outlined" class="pa-4 mb-3">
      <component :is="example.component" />
    </v-card>
    <p class="text-body-large mb-1">Usage <code>demo/examples/{{ example.file }}</code></p>
    <pre class="snippet" tabindex="0"><code>{{ example.source }}</code></pre>
  </section>

  <section v-if="docs.length > 0" class="mb-6" aria-label="Props, events and slots">
    <h2 class="text-title-large mb-2">Props, events and slots</h2>
    <div v-for="doc in docs" :key="doc.name" class="mb-4" :data-catalog="doc.name">
      <h3 class="text-body-large mb-1">
        <code>{{ doc.name }}</code>
      </h3>
      <p v-if="doc.purpose" class="mb-2">{{ doc.purpose }}</p>
      <div v-if="doc.props.length > 0" class="table-scroll" tabindex="0" role="region" :aria-label="`${doc.name} props`">
        <table class="catalog">
          <thead>
            <tr><th scope="col">Prop</th><th scope="col">Type</th><th scope="col">Default</th><th scope="col">Required</th></tr>
          </thead>
          <tbody>
            <tr v-for="prop in doc.props" :key="prop.name">
              <th scope="row"><code>{{ prop.name }}</code></th>
              <td><code>{{ prop.type }}</code></td>
              <td><code v-if="prop.default !== ''">{{ prop.default }}</code></td>
              <td>{{ prop.required ? "yes" : "" }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else class="mb-1">No props.</p>
      <p v-if="doc.events.length > 0" class="mt-2 d-flex flex-wrap ga-2">
        Events: <code v-for="event in doc.events" :key="event">{{ event }}</code>
      </p>
      <p v-if="doc.slots.length > 0" class="mt-1 d-flex flex-wrap ga-2">
        Slots: <code v-for="slot in doc.slots" :key="slot">{{ slot }}</code>
      </p>
    </div>
  </section>

  <section class="mb-6">
    <h2 class="text-title-large mb-2">Keyboard</h2>
    <ul class="ml-6 notes"><li v-for="note in page.keyboard" :key="note">{{ note }}</li></ul>
  </section>
  <section class="mb-6">
    <h2 class="text-title-large mb-2">Accessibility</h2>
    <ul class="ml-6 notes"><li v-for="note in page.a11y" :key="note">{{ note }}</li></ul>
  </section>

  <nav class="pager" aria-label="More pages">
    <v-btn v-if="around.previous" :to="`/${around.previous.slug}`" variant="outlined" min-height="44" prepend-icon="mdi-chevron-left">
      <span class="sr-only">Previous: </span>{{ around.previous.title }}
    </v-btn>
    <v-btn to="/" variant="text" min-height="44">All components</v-btn>
    <v-btn v-if="around.next" :to="`/${around.next.slug}`" variant="outlined" min-height="44" append-icon="mdi-chevron-right">
      <span class="sr-only">Next: </span>{{ around.next.title }}
    </v-btn>
  </nav>
</template>

<style scoped>
.pager {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}
/* Long titles ("UiThemeSwitch, useTheme") wrap inside the button instead of widening the phone page. */
.pager :deep(.v-btn) {
  max-width: 100%;
  height: auto;
  min-height: 44px;
  padding-block: 6px;
  white-space: normal;
}
.pager :deep(.v-btn__content) {
  white-space: normal;
  text-align: start;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
/* A note may name a long call (`useBusy().trackRouter(router)`): it breaks inside the word on a 320 px phone. */
.notes li {
  overflow-wrap: anywhere;
}
.table-scroll {
  overflow: auto;
}
.catalog {
  border-collapse: collapse;
  font-size: 0.875rem;
}
.catalog th,
.catalog td {
  padding: 4px 12px 4px 0;
  text-align: left;
  vertical-align: top;
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), 0.12);
}
.snippet {
  overflow: auto;
  padding: 12px;
  border-radius: 4px;
  background: rgba(var(--v-theme-on-surface), 0.06);
  font-size: 0.85rem;
}
</style>
