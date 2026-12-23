<script setup lang="ts">
import { ref } from "vue";

import { UiDiagram } from "@evocaslab/ui";

// An Atlas drawing goes in the slot (`evocaslab-atlas render <view> --format svg --id-prefix x`); this one is written
// by hand to show the marks: `data-atlas` on the svg, `data-id` on a box, `data-from` and `data-to` on a line.
const boxes = [
  { id: "web", name: "Web app", about: "What members use.", x: 20 },
  { id: "api", name: "API", about: "Loans and the catalog.", x: 200 },
  { id: "db", name: "Database", about: "Where the loans are kept.", x: 380 },
];
const pinned = ref<string | null>(null);
</script>

<template>
  <UiDiagram v-model:selected="pinned">
    <svg data-atlas="demo" viewBox="0 0 540 120" width="540" height="120" role="img" aria-label="Web app, API, database">
      <g class="edge" data-from="web" data-to="api"><path d="M160,60 L200,60" fill="none" stroke="currentColor" stroke-width="2" /></g>
      <g class="edge" data-from="api" data-to="db"><path d="M340,60 L380,60" fill="none" stroke="currentColor" stroke-width="2" /></g>
      <g v-for="box in boxes" :key="box.id" class="node" :data-id="box.id">
        <title>{{ box.name }}</title>
        <desc>{{ box.about }}</desc>
        <rect :x="box.x" y="30" width="140" height="60" rx="6" fill="none" stroke="currentColor" stroke-width="1.5" />
        <text :x="box.x + 70" y="66" text-anchor="middle" font-size="15" fill="currentColor">{{ box.name }}</text>
      </g>
    </svg>
  </UiDiagram>
  <p>Pinned box: {{ pinned ?? "none" }}</p>
</template>
