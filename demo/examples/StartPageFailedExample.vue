<script setup lang="ts">
import { ref } from "vue";

import { UiSetAsStartPage, UiStartPageSetting } from "@evocaslab/ui";

const choices = [
  { id: "inbox", label: "Inbox" },
  { id: "archive", label: "Archive" },
];
const start = ref("inbox");
// The server refuses every save: the old choice stays and `error-text` is an alert.
const refuse = (): Promise<void> => Promise.reject(new Error("offline"));
</script>

<template>
  <!-- Pick Archive, or press the button, to see the failed save -->
  <div data-demo-state="start-page-failed">
    <div style="margin-block-end: 0.75rem">
      <UiStartPageSetting v-model="start" label="Landing page" :choices="choices" :save="refuse" error-text="The server did not save the landing page." />
    </div>
    <UiSetAsStartPage
      page="archive"
      :saved="start"
      label="Open the archive after login"
      active-label="The archive opens after login"
      error-text="The server did not save the archive as the start page."
      :save="refuse"
    />
  </div>
</template>
