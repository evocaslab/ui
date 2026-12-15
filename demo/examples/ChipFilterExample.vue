<script setup lang="ts">
import { ref } from "vue";
import { UiChipFilter } from "@evocaslab/ui";

const groups = [
  { id: "web", label: "Web" },
  { id: "ops", label: "Operations" },
];
const items = [
  { id: "vue", label: "Vue", group: "web", detail: "Single-file components, Vitest and axe checks." },
  { id: "ts", label: "TypeScript", group: "web", detail: "Strict mode, no casts." },
  { id: "docker", label: "Docker", group: "ops", detail: "Small images, rootless where possible." },
  { id: "ci", label: "Continuous integration", group: "ops", detail: "One required check per pull request." },
];
const selected = ref<string | null>(null);
</script>

<template>
  <UiChipFilter v-model="selected" label="Skills" :groups="groups" :items="items" />
</template>
