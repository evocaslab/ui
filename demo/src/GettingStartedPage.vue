<script setup lang="ts">
import { UiExternalLink } from "@evocaslab/ui";
import { CHANGELOG_URL, REPO_URL, sourceUrl } from "../site";
import CodeBlock from "./CodeBlock.vue";

// The install line pins the tag of the build the reader is looking at, so it never names an older release.
const install = `pnpm add github:evocaslab/ui#v${__BUILD_VERSION__}`;
// demo/snippets/*.txt: the plain text (for the copy button) and the same text highlighted at build time (demo/highlight.ts).
const raw = import.meta.glob<string>("../snippets/*.txt", { eager: true, query: "?raw", import: "default" });
const highlighted = import.meta.glob<string>("../snippets/*.txt", { eager: true, query: "?highlight", import: "default" });
const text = (name: string): string => (raw[`../snippets/${name}`] ?? "").trimEnd();
const html = (name: string): string | undefined => highlighted[`../snippets/${name}`];
const setup = text("setup.ts.txt");
const use = text("use.vue.txt");
const agents = "npx skills add evocaslab/ui";
</script>

<template>
  <h1 class="text-headline-large mb-2">Getting started</h1>
  <p class="mb-4">
    Shared Vue 3 components and helpers. The package ships TypeScript and <code>.vue</code> sources, so your Vite build
    compiles them; there is no separate build step and no runtime network access.
  </p>

  <h2 id="install" class="text-title-large mb-2">Install</h2>
  <p class="mb-2">
    A git dependency pinned to an exact tag, never a range or a branch: the lockfile diff is the upgrade. This line pins
    the version of this site.
  </p>
  <CodeBlock :code="install" label="install command" />
  <p class="mb-4">
    <code>vue</code> (3.5 or newer) is a peer dependency, <code>vuetify</code> (3 or 4) and <code>vue-router</code> are
    optional peers: your app's single copy is used.
  </p>

  <h2 id="set-up" class="text-title-large mb-2">Set up</h2>
  <p class="mb-2">Each component imports its own CSS. Add the shared focus ring once:</p>
  <CodeBlock :code="setup" :html="html('setup.ts.txt')" label="setup code" />

  <h2 id="use" class="text-title-large mb-2">Use a component</h2>
  <CodeBlock :code="use" :html="html('use.vue.txt')" label="usage example" />
  <p class="mb-4">
    Every component has a page here with a live example, its source, the props, events and slots, and keyboard and
    accessibility notes. Search them from <router-link to="/">All components</router-link>.
  </p>

  <h2 id="ai-agents" class="text-title-large mb-2">Use with AI agents</h2>
  <p class="mb-2">The package ships a catalog, snippets, the look rules and one skill for coding agents:</p>
  <CodeBlock :code="agents" label="agent skill install command" />

  <h2 id="upgrade" class="text-title-large mb-2">Upgrade</h2>
  <ol class="ml-6 mb-4 steps">
    <li>Change the tag in your <code>package.json</code> (<code>#vX.Y.Z</code>) and run <code>pnpm install</code>.</li>
    <li>
      Read the <UiExternalLink :href="CHANGELOG_URL">changelog</UiExternalLink> between the two tags, the Migration
      lines first.
    </li>
    <li>Run your app's checks; if they fail, stay on the old tag.</li>
  </ol>

  <h2 id="more" class="text-title-large mb-2">More</h2>
  <ul class="ml-6 mb-4 steps">
    <li><UiExternalLink :href="`${REPO_URL}#readme`">README</UiExternalLink>: where it runs, look variables, test helpers.</li>
    <li><UiExternalLink :href="sourceUrl('docs/components.md')">Component catalog</UiExternalLink> as one Markdown file.</li>
    <li><UiExternalLink :href="sourceUrl('DESIGN.md')">Design rules</UiExternalLink>: the look and the do and don't list.</li>
    <li><UiExternalLink :href="`${REPO_URL}/issues`">Issues</UiExternalLink>: report a bug or ask for a component.</li>
  </ul>
</template>

<style scoped>
.steps li {
  margin-bottom: 4px;
  overflow-wrap: anywhere;
}
</style>
