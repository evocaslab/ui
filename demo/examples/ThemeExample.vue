<script setup lang="ts">
import { ref } from "vue";

import { themeInitScript, UiThemeSwitch, useTheme } from "@evocaslab/ui";

// Demo-only: a detached element, so the demo page itself keeps its look. An app omits `root` (it defaults to <html>).
const stage = document.createElement("div");
const saved = ref("nothing saved yet");
const theme = useTheme({
  storageKey: "demo.theme",
  root: stage,
  // The per-account copy: an app calls its API here.
  save: (preference) => {
    saved.value = `saved for the account: ${preference}`;
  },
});
</script>

<template>
  <p>
    Compact menu (the default):
    <UiThemeSwitch :model-value="theme.preference.value" @update:model-value="theme.setPreference" />
  </p>
  <p>
    Segmented:
    <UiThemeSwitch variant="segmented" :model-value="theme.preference.value" @update:model-value="theme.setPreference" />
  </p>
  <button type="button" @click="theme.cycle()">Cycle</button>
  <p>Chosen: {{ theme.preference.value }}; applied: {{ theme.resolved.value }}; {{ saved }}</p>
  <p>Put this in the &lt;head&gt; of index.html so the theme is set before the first paint:</p>
  <pre><code>&lt;script&gt;{{ themeInitScript("demo.theme") }}&lt;/script&gt;</code></pre>
</template>
