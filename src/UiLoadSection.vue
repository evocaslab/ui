<script lang="ts">
export default { inheritAttrs: false };
</script>

<script setup lang="ts">
import { computed, useTemplateRef } from "vue";

import "./shell/shell.css";
import { fmt } from "./lists/listText";
import { useFocusAfterSwap } from "./shell/keepFocus";
import { useShellText } from "./shell/shellText";

/**
 * One section of a page that loads on its own: a placeholder of about the content's size while the first answer is
 * pending (a labelled spinner joins it after 200 ms, so a fast load never flashes it), an error with a retry button when
 * there is none, else the default slot. With `error` and `pending` together (a retry that keeps the old error on screen)
 * the retry button says it is working and ignores presses. After a retry by keyboard the focus follows: to the
 * placeholder, then to the content. Data already on screen stays while it renews: pass `pending` only for a section
 * without data. `error` is a message or an `Error`; the `error` slot (scope `{ message }`) replaces its text and the `hint`
 * slot adds help under it; the `icon` slot puts an icon before the error text. `testid` sets `data-testid` to
 * `<testid>-skeleton` on the placeholder and `<testid>-error` on the error box (it wins over a `data-testid` attribute). The wrapper is `aria-busy` and announces `label` as a polite status. Replace the placeholder with the
 * `skeleton` slot. Attributes (a `data-testid`, a class) go on the placeholder and on the error box, not on the content.
 */
const props = withDefaults(defineProps<{ pending: boolean; error?: Error | string | null; label: string; height?: number; testid?: string | undefined }>(), { error: "", height: 120 });
const emit = defineEmits<{ retry: [] }>();
const text = useShellText();
const message = computed(() => (props.error instanceof Error ? props.error.message : (props.error ?? "")));
const failed = computed(() => message.value !== "" || props.error instanceof Error);
const box = useTemplateRef<HTMLElement>("box");
useFocusAfterSwap(
  () => (failed.value ? "error" : props.pending ? "pending" : "ready"),
  () => box.value,
);
function retry(): void {
  if (!props.pending) emit("retry");
}
</script>

<template>
  <div v-if="pending && !failed" ref="box" v-bind="$attrs" :data-testid="testid === undefined ? $attrs['data-testid'] : `${testid}-skeleton`" class="ui-load" aria-busy="true" :style="{ minHeight: `${height}px` }">
    <span class="ui-load__sr" role="status">{{ fmt(text.loadingLabel, { label }) }}</span>
    <div class="ui-load__hint" aria-hidden="true"><span class="ui-load__spin" /><span>{{ label }}</span></div>
    <slot name="skeleton"><div class="ui-load__block" :style="{ height: `${height}px` }" /></slot>
  </div>
  <div v-else-if="failed" ref="box" v-bind="$attrs" :data-testid="testid === undefined ? $attrs['data-testid'] : `${testid}-error`" class="ui-load__error" role="alert">
    <div><slot name="icon" /><slot name="error" :message="message"><p>{{ message }}</p></slot><slot name="hint" /></div>
    <button type="button" class="ui-load__retry" :aria-disabled="pending ? 'true' : undefined" @click="retry">{{ pending ? text.busy : text.retry }}</button>
  </div>
  <slot v-else />
</template>
