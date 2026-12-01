<script setup lang="ts">
import { UiCopyButton } from "@evocaslab/ui";

/** A code sample with a copy button (the library's `UiCopyButton`) that copies exactly the text shown. */
defineProps<{ code: string; label: string }>();
</script>

<template>
  <div class="code-block">
    <pre class="snippet" tabindex="0" role="region" :aria-label="label"><code>{{ code }}</code></pre>
    <UiCopyButton class="code-block__copy" :value="code" :label="label" />
  </div>
</template>

<style scoped>
.code-block {
  position: relative;
  margin-bottom: 12px;
}
.snippet {
  overflow: auto;
  /* Room on the right for the copy button, so it never covers the first line's end. */
  padding: 12px 56px 12px 12px;
  border-radius: 4px;
  background: rgba(var(--v-theme-on-surface), 0.06);
  font-size: 0.85rem;
}
.code-block__copy {
  position: absolute;
  top: 2px;
  right: 2px;
}
</style>
