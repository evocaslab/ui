<script setup lang="ts">
import { ref } from "vue";

import { UiImportDialog } from "@evocaslab/ui";
import type { ImportCheck } from "@evocaslab/ui";

const open = ref(false);
const check = (): Promise<ImportCheck> => Promise.resolve({ rows: 2, errors: [] });
// The write fails: the message of the thrown error is shown and the dialog stays open.
const importer = (): Promise<void> => Promise.reject(new Error("The server refused the file: the tag limit is reached."));
</script>

<template>
  <!-- Pick any file, then press Import -->
  <div data-demo-state="import-failed">
    <v-btn @click="open = true">Import tags (the server refuses)</v-btn>
  </div>
  <UiImportDialog v-model="open" name="demo-import-refused" title="Import tags" :check="check" :importer="importer" />
</template>
