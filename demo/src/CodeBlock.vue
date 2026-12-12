<script setup lang="ts">
import { UiCopyButton } from "@evocaslab/ui";

/**
 * A code sample with a copy button (the library's `UiCopyButton`) that copies exactly the plain text. `html` is the
 * same code highlighted at build time (`demo/highlight.ts`, token spans only); without it the text is shown as is.
 */
defineProps<{ code: string; label: string; html?: string | undefined }>();
</script>

<template>
  <div class="code-block">
    <pre class="snippet" tabindex="0" role="region" :aria-label="label"><!-- eslint-disable-next-line vue/no-v-html -- build-time Shiki output, text escaped by Shiki --><!-- omma:ignore vue-v-html build-time Shiki output, text escaped by Shiki --><code v-if="html" v-html="html" /><code v-else>{{ code }}</code></pre>
    <UiCopyButton class="code-block__copy" :value="code" :label="label" />
  </div>
</template>

<style scoped>
.code-block {
  position: relative;
  margin-bottom: 12px;
}
.snippet {
  /* Token colours (Shiki's css-variables theme): each is at least 4.5:1 on the tinted block, light and dark
     (e2e/code-highlight.spec.ts). */
  --sh-foreground: #1f2328;
  --sh-token-comment: #59636e;
  --sh-token-keyword: #b3002d;
  --sh-token-string: #05603a;
  --sh-token-string-expression: #05603a;
  --sh-token-constant: #0550ae;
  --sh-token-function: #6639ba;
  --sh-token-parameter: #953800;
  --sh-token-punctuation: #3d444d;
  --sh-token-link: #0550ae;
  overflow: auto;
  /* Room on the right for the copy button, so it never covers the first line's end. */
  padding: 12px 56px 12px 12px;
  border-radius: 4px;
  background: rgba(var(--v-theme-on-surface), 0.06);
  color: var(--sh-foreground);
  font-size: 0.85rem;
}
:global(.v-theme--dark .snippet) {
  --sh-foreground: #e6edf3;
  --sh-token-comment: #9198a1;
  --sh-token-keyword: #ff7b72;
  --sh-token-string: #a5d6ff;
  --sh-token-string-expression: #a5d6ff;
  --sh-token-constant: #79c0ff;
  --sh-token-function: #d2a8ff;
  --sh-token-parameter: #ffa657;
  --sh-token-punctuation: #c9d1d9;
  --sh-token-link: #79c0ff;
}
/* Forced colours: the browser paints every token in the system text colour on the system background. */
@media (forced-colors: active) {
  .snippet {
    --sh-foreground: CanvasText;
    --sh-token-comment: CanvasText;
    --sh-token-keyword: CanvasText;
    --sh-token-string: CanvasText;
    --sh-token-string-expression: CanvasText;
    --sh-token-constant: CanvasText;
    --sh-token-function: CanvasText;
    --sh-token-parameter: CanvasText;
    --sh-token-punctuation: CanvasText;
    --sh-token-link: CanvasText;
  }
}
.code-block__copy {
  position: absolute;
  top: 2px;
  right: 2px;
}
</style>
