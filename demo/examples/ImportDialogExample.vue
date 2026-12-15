<script setup lang="ts">
import { ref } from "vue";
import { UiImportDialog } from "@evocaslab/ui";
import type { ImportCheck } from "@evocaslab/ui";

const open = ref(false);
const done = ref("");

// The app's check: read the file and report rows and problems, without writing anything.
async function check(file: File): Promise<ImportCheck> {
  const lines = (await file.text()).split(/\r?\n/).filter((line) => line.trim() !== "");
  const errors = lines.flatMap((line, index) => (line.split(",").length === 2 ? [] : [{ row: index + 1, message: "Expected two columns: name, email." }]));
  return { rows: lines.length, errors };
}
// The app's write: only called for a clean file.
async function importer(file: File): Promise<void> {
  done.value = `Imported ${file.name}`;
}
</script>

<template>
  <v-btn @click="open = true">Import people</v-btn>
  <p>Pick a text file with lines like "Ada, ada@example.org". A line with another number of columns is listed by row.</p>
  <p v-if="done" role="status">{{ done }}</p>
  <UiImportDialog v-model="open" name="demo-import" title="Import people" accept=".csv,.txt,text/plain" :check="check" :importer="importer">
    <template #help>
      <p>One person per line: name, email.</p>
    </template>
  </UiImportDialog>
</template>
