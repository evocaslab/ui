<script setup lang="ts">
import { computed } from "vue";

import "./shell/shell.css";
import type { ErrorPageKind } from "./shell/errorPage";
import { useShellText } from "./shell/shellText";

/**
 * A full-page state for `kind`: "not-found", "offline", "error" or "forbidden", each with a title and a text in plain
 * words (override with `title` and `text`). Actions: `retry` (default for offline and error) and `home` (default for
 * not-found, forbidden and error) emit `retry` / `home`; `actions` picks them (`[]` shows none), the `actions` slot adds
 * its content after the buttons (it does not replace them; pass `actions: []` to replace) and the `illustration` slot holds a decorative picture. `"report"` in `actions` adds a "Report" button
 * (emits `report`; the app opens `UiProblemReport` with this error ticked); it is never a default. `headingLevel` sets the title's `h` level (1).
 */
const props = withDefaults(
  defineProps<{
    kind: ErrorPageKind;
    title?: string | undefined;
    text?: string | undefined;
    actions?: readonly ("retry" | "home" | "report")[] | undefined;
    headingLevel?: 1 | 2 | 3;
  }>(),
  { title: undefined, text: undefined, actions: undefined, headingLevel: 1 },
);
const emit = defineEmits<{ retry: []; home: []; report: [] }>();
const shell = useShellText();

const words = computed(() => {
  switch (props.kind) {
    case "not-found":
      return { title: shell.notFoundTitle, text: shell.notFoundText, actions: ["home"] as const };
    case "offline":
      return { title: shell.offlineTitle, text: shell.offlineText, actions: ["retry"] as const };
    case "forbidden":
      return { title: shell.forbiddenTitle, text: shell.forbiddenText, actions: ["home"] as const };
    default:
      return { title: shell.errorTitle, text: shell.errorText, actions: ["retry", "home"] as const };
  }
});
const shown = computed<readonly ("retry" | "home" | "report")[]>(() => props.actions ?? words.value.actions);
</script>

<template>
  <section class="ui-error-page" :class="`ui-error-page--${kind}`" :data-kind="kind">
    <div v-if="$slots.illustration" aria-hidden="true"><slot name="illustration" /></div>
    <component :is="`h${headingLevel}`" class="ui-error-page__title">{{ title ?? words.title }}</component>
    <p class="ui-error-page__text">{{ text ?? words.text }}</p>
    <div class="ui-error-page__actions">
      <button v-if="shown.includes('retry')" type="button" class="ui-btn" @click="emit('retry')">{{ shell.retry }}</button>
      <button v-if="shown.includes('home')" type="button" class="ui-btn" @click="emit('home')">{{ shell.home }}</button>
      <button v-if="shown.includes('report')" type="button" class="ui-btn" @click="emit('report')">{{ shell.report }}</button>
      <slot name="actions" />
    </div>
  </section>
</template>
