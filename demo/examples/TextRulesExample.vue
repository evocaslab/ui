<script setup lang="ts">
// An app imports the rules once, in main.ts: import "@evocaslab/ui/look.css";
// The rules reach every heading and paragraph, so this page shows them in a frame of its own.
import rules from "../../src/look.css?inline";

const sample = `
<main class="ui-sections">
  <h1>Page title</h1>
  <section class="ui-titled">
    <h2>Section</h2>
    <p>Text under the title, one step below it.</p>
    <p class="ui-text-small">Small text: details, never smaller than this.</p>
  </section>
  <section class="ui-titled">
    <h3>Group</h3>
    <div class="ui-fields">
      <p class="ui-text">Fields stand 12 px apart,</p>
      <p role="status"></p>
      <p class="ui-text">and an empty status line adds no gap.</p>
    </div>
  </section>
</main>`;
const page = `<!doctype html><html lang="en"><head><title>Text and gap rules</title><style>${rules}
body { margin: 0; padding: 1rem; font-family: system-ui, sans-serif; color: #111; background: #fff; }</style></head><body>${sample}</body></html>`;
</script>

<template>
  <!-- A picture made of text, with nothing to press: out of the Tab order, where a frame would show no focus ring. -->
  <iframe title="A page that follows the text and gap rules" :srcdoc="page" tabindex="-1" class="text-rules-frame" />
</template>

<style scoped>
.text-rules-frame {
  width: 100%;
  height: 22rem;
  border: 1px solid color-mix(in srgb, currentColor 20%, transparent);
  border-radius: var(--ui-card-radius, 0.5rem);
}
</style>
