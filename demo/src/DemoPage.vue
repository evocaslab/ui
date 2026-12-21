<script setup lang="ts">
import { computed } from "vue";

import { UiExternalLink } from "@evocaslab/ui";
import { pageComponents } from "../catalog";
import { pages, type DemoPage } from "../registry";
import { neighbours } from "../search";
import { registryLine, sourceUrl } from "../site";
import { whyBlocks } from "../why";
import CodeBlock from "./CodeBlock.vue";
import InlineMarkdown from "./InlineMarkdown.vue";
import SectionHeading from "./SectionHeading.vue";

const props = defineProps<{ page: DemoPage }>();

const components = import.meta.glob<{ default: object }>("../examples/*.vue", { eager: true });
const sources = import.meta.glob<string>("../examples/*.vue", { eager: true, query: "?raw", import: "default" });
// The same sources highlighted at build time (demo/highlight.ts); the copy button still copies the plain text above.
const highlighted = import.meta.glob<string>("../examples/*.vue", { eager: true, query: "?highlight", import: "default" });
const registrySource = Object.values(
  import.meta.glob<string>("../registry.ts", { eager: true, query: "?raw", import: "default" }),
)[0] ?? "";

const around = computed(() => neighbours(pages, props.page.slug));

/** The page's entry in demo/registry.ts, at its line when the slug is found. */
const editUrl = computed(() => {
  const line = registryLine(registrySource, props.page.slug);
  return `${sourceUrl("demo/registry.ts")}${line === undefined ? "" : `#L${String(line)}`}`;
});

const docs = computed(() => pageComponents(props.page));

/** The page's sections in order, by the ids their headings carry: the "Sections of this page" links. */
const toc = computed(() => [
  ...props.page.examples.map((_file, index) => ({
    id: `example-${index + 1}`,
    label: props.page.examples.length > 1 ? `Live example ${index + 1}` : "Live example",
  })),
  ...(docs.value.length > 0 ? [{ id: "api", label: "Props, events and slots" }] : []),
  { id: "keyboard", label: "Keyboard" },
  { id: "accessibility", label: "Accessibility" },
]);
const examples = computed(() =>
  props.page.examples.map((file) => ({
    file,
    component: components[`../examples/${file}`]?.default,
    source: (sources[`../examples/${file}`] ?? "").trimEnd(),
    html: highlighted[`../examples/${file}`],
  })),
);
</script>

<template>
  <h1 class="text-headline-large mb-2">{{ page.title }}</h1>
  <p class="mb-2">{{ page.summary }}</p>
  <p v-if="page.exports.length > 0" class="mb-4 d-flex flex-wrap ga-2">
    Exports: <code v-for="name in page.exports" :key="name">{{ name }}</code>
  </p>

  <nav class="toc mb-6" aria-label="Sections of this page">
    <h2 class="text-body-large mb-1">Sections of this page</h2>
    <ul class="toc-list">
      <li v-for="entry in toc" :key="entry.id">
        <RouterLink :to="{ hash: `#${entry.id}` }" class="toc-link">{{ entry.label }}</RouterLink>
      </li>
    </ul>
  </nav>
  <section v-for="(example, index) in examples" :key="example.file" class="mb-6" :aria-label="`Example ${example.file}`">
    <SectionHeading :id="`example-${index + 1}`" :label="`Live example ${index + 1}`" class="text-title-large mb-2">
      Live example
    </SectionHeading>
    <v-card variant="outlined" class="example-frame pa-4 mb-3">
      <component :is="example.component" />
    </v-card>
    <p class="text-body-large mb-1 usage">
      <span>Usage <code>demo/examples/{{ example.file }}</code></span>
      <UiExternalLink :href="sourceUrl(`demo/examples/${example.file}`)">View source on GitHub</UiExternalLink>
    </p>
    <CodeBlock :code="example.source" :html="example.html" :label="`${example.file} source`" />
  </section>

  <section v-if="docs.length > 0" class="mb-6" aria-label="Props, events and slots">
    <SectionHeading id="api" label="Props, events and slots" class="text-title-large mb-2">
      Props, events and slots
    </SectionHeading>
    <div v-for="doc in docs" :key="doc.name" class="mb-4" :data-catalog="doc.name">
      <h3 class="text-body-large mb-1 usage">
        <code>{{ doc.name }}</code>
        <UiExternalLink :href="sourceUrl(`src/${doc.name}.vue`)" class="source-link">Source</UiExternalLink>
      </h3>
      <p v-if="doc.purpose" class="mb-2">{{ doc.purpose }}</p>
      <div v-if="doc.why" class="why mb-2">
        <h4 class="text-body-large">Why</h4>
        <template v-for="(block, at) in whyBlocks(doc.why)" :key="at">
          <p v-if="block.kind === 'text'" class="mb-2"><InlineMarkdown :text="block.text" /></p>
          <template v-else>
            <p class="mb-1">{{ block.intro }}</p>
            <ul class="ml-6 mb-2">
              <li v-for="item in block.items" :key="item"><InlineMarkdown :text="item" /></li>
            </ul>
          </template>
        </template>
      </div>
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
    <SectionHeading id="keyboard" label="Keyboard" class="text-title-large mb-2">Keyboard</SectionHeading>
    <ul class="ml-6 notes"><li v-for="note in page.keyboard" :key="note">{{ note }}</li></ul>
  </section>
  <section class="mb-6">
    <SectionHeading id="accessibility" label="Accessibility" class="text-title-large mb-2">Accessibility</SectionHeading>
    <ul class="ml-6 notes"><li v-for="note in page.a11y" :key="note">{{ note }}</li></ul>
  </section>

  <p class="mb-4">
    <UiExternalLink :href="editUrl">Edit this page on GitHub</UiExternalLink>
    (the summary and the notes are in <code>demo/registry.ts</code>, the props come from the component's source).
  </p>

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
.toc-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0 16px;
  padding: 0;
  list-style: none;
}
.toc-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
}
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
/* Vuetify clips a card's content; an example's open menu or popup must show whole, over what follows the frame. */
.example-frame {
  overflow-x: clip;
  overflow-y: visible;
}
/* The card is its own stacking context (z-index 0), so what follows it would paint over an open menu: the frame with
   an expanded menu button inside, where the open menu is, goes on top. */
.example-frame:has(.ui-choice--menu [aria-expanded="true"]) {
  z-index: 2;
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
/* A record names test files and calls: they break inside the word on a 320 px phone. */
.why {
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
/* The file name and its source link on one line when there is room, the link below it on a phone. */
.usage {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  align-items: baseline;
  overflow-wrap: anywhere;
}
.source-link {
  font-size: 0.875rem;
  font-weight: 400;
}
</style>
