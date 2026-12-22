<script setup lang="ts">
import "./shell/shell.css";

import { keepFocusAfterRemoval } from "./shell/focusAfterRemove";
import { useShellText } from "./shell/shellText";

/**
 * One error message pinned to the bottom of the screen. It stays until it is closed: a timed message can vanish before a
 * screen reader or a slow reader gets to it. `v-model` is the message; an empty string hides it, and the Close button (at
 * least 44 px) sets it back to `""`. It is an `alert`, so it is announced at once. Customize with `--ui-snack-bg` and
 * `--ui-snack-fg`. For messages that may expire use the toast host instead. The `alert` region stays in the page while
 * empty, so the first message is announced too (some screen readers skip a region inserted with its text).
 * `reportable` adds a "Report" button before Close that emits `report` with the message (the app opens
 * `UiProblemReport` with that error ticked); the snack stays until the user closes it.
 */
defineOptions({ inheritAttrs: false });
const message = defineModel<string>({ default: "" });
defineProps<{ reportable?: boolean }>();
const emit = defineEmits<{ report: [message: string] }>();
const text = useShellText();

function close(event: Event): void {
  // The focused Close button goes away with the snack: hand the focus to the next control first.
  keepFocusAfterRemoval(event.currentTarget instanceof Element ? event.currentTarget.closest(".ui-snack") : null);
  message.value = "";
}
</script>

<template>
  <div class="ui-snack-region" role="alert">
    <div v-if="message !== ''" v-bind="$attrs" class="ui-snack">
      <span class="ui-snack__text">{{ message }}</span>
      <button v-if="reportable === true" type="button" class="ui-snack__report" @click="emit('report', message)">{{ text.report }}</button>
      <button type="button" class="ui-snack__close" @click="close">{{ text.close }}</button>
    </div>
  </div>
</template>
