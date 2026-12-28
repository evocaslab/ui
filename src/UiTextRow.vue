<script setup lang="ts">
import "./pages/pages.css";

/**
 * A row of a page with text and its buttons. The text keeps at least 16rem and wraps inside its own space; when the
 * buttons would leave it less, they move under it, so they never squeeze it into a column of single words. Slots:
 * default (the text: a sentence, or a title and a note) and `actions` (the row's buttons).
 *
 * Use instead of: a hand-built `display: flex` row of text and buttons.
 * Never combine with: the rows of a list made with `useList`, which have their own actions.
 */
</script>

<template>
  <div class="ui-text-row">
    <div class="ui-text-row__text"><slot /></div>
    <div v-if="$slots.actions" class="ui-text-row__actions"><slot name="actions" /></div>
  </div>
</template>
