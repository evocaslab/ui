<script setup lang="ts">
import { ref } from "vue";

import { UiEntityFields, UiEntityMark, UiIconField, UiTagsField } from "@evocaslab/ui";
import type { EntityValues } from "@evocaslab/ui";

const icons = [
  { value: "star", name: "Star", path: "M12 3l2.7 5.6 6.3.9-4.5 4.4 1 6.1-5.5-3-5.5 3 1-6.1L3 9.5l6.3-.9z" },
  { value: "home", name: "Home", path: "M3 11l9-8 9 8M5 10v10h14V10" },
  { value: "bell", name: "Bell", path: "M6 17V11a6 6 0 0112 0v6H4h16M10 20h4" },
];
const palette = [
  { color: "#3D5A80", name: "Blue" },
  { color: "#FFD54F", name: "Yellow" },
];
const entity = ref<EntityValues>({ name: "Beehives", description: "Bees and their hives.", icon: "star", color: "#FFD54F", tags: ["outdoor"] });
// An app uploads the file and answers with an id; this page keeps it in memory.
const pictures = new Map<string, string>();
const fileUrl = (id: string): string | undefined => pictures.get(id);
function upload(file: File): void {
  const id = String(pictures.size + 1);
  pictures.set(id, URL.createObjectURL(file));
  entity.value = { ...entity.value, icon: `file:${id}` };
}
const invalid = ref(false);
const saved = ref("");
const folder = ref("");
const labels = ref<string[]>([]);
</script>

<template>
  <form style="display: grid; gap: 1rem; max-width: 28rem" @submit.prevent="saved = JSON.stringify(entity)">
    <UiEntityFields v-model="entity" :icons="icons" :palette="palette" :name-maxlength="64" :description-maxlength="2000" :fields="['name', 'description', 'tags', 'icon', 'color']" :tag-suggestions="['outdoor', 'spring', 'urgent']" tag-create own-picture :file-url="fileUrl" @pick="upload" @update:invalid="invalid = $event" />
    <button type="submit" class="ui-btn">Save</button>
    <p role="status">{{ invalid ? "Fix the colour or emoji before saving." : saved }}</p>
  </form>
  <ul style="display: flex; gap: 1rem; list-style: none; padding: 0">
    <li><UiEntityMark name="Beehives" :color="entity.color" /> Beehives</li>
    <li><UiEntityMark name="Garden" icon="emoji:🌱" /> Garden</li>
    <li><UiEntityMark name="Orchard" /> Orchard</li>
  </ul>
  <UiIconField v-model="folder" :icons="icons" label="Folder icon" />
  <UiTagsField v-model="labels" label="Folder tags" :suggestions="['archive', 'shared']" create />
</template>
