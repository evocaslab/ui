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
  <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: 1rem; margin-top: 1rem">
    <section
      v-for="mode in (['light', 'dark'] as const)"
      :key="mode"
      :data-theme="mode"
      :aria-label="`${mode} scrollbar preview`"
      tabindex="0"
      class="ui-scroll--stable"
      style="height: 8rem; overflow-y: auto; padding: 0.75rem; border: 1px solid currentColor; border-radius: 6px; background: Canvas; color: CanvasText"
    >
      <p style="margin-top: 0; font-weight: 600">{{ mode }} scrollbar</p>
      <p v-for="n in 8" :key="n" style="margin: 0.25rem 0">Scrollable item {{ n }} inside {{ mode }} container.</p>
    </section>
  </div>
</template>
