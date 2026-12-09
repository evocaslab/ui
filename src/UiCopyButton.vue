<script setup lang="ts">
import { computed, getCurrentScope, onScopeDispose, ref } from "vue";

import "./shell/shell.css";
import { copyText } from "./shell/clipboard";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";

const COPY_ICON = "M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1Zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Zm0 16H8V7h11v14Z";
const CHECK_ICON = "M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2Z";

/**
 * A button that copies `value` (a token, a URL, an id), or what a `value` function returns when clicked (sync or async;
 * if it throws or rejects, the copy failed). `label` names what is copied and the button reads "Copy <label>";
 * afterwards a polite status says "Copied" (or why not) and the icon shows a check for 1.5 s. Icon only by default;
 * `text` shows words next to the icon, and the accessible name then contains them. `showError` also shows the failure
 * text next to the button until the next click. At least 44 px.
 */
const props = defineProps<{ value: string | (() => string | Promise<string>); label: string; text?: string; showError?: boolean }>();
const emit = defineEmits<{ copied: []; failed: [] }>();
const texts = useShellText();
const state = ref<"idle" | "copied" | "failed">("idle");
let timer: ReturnType<typeof setTimeout> | undefined;
let busy = false;
const name = computed(() => {
  const full = fmt(texts.copy, { n: props.label });
  // WCAG 2.5.3 (label in name): what is read on the button must be part of what it is called.
  if (!props.text || full.toLowerCase().includes(props.text.toLowerCase())) return full;
  return `${props.text}: ${full}`;
});
const status = computed(() => ({ idle: "", copied: texts.copied, failed: texts.copyFailed })[state.value]);
const errorShown = computed(() => props.showError && state.value === "failed");

async function write(): Promise<boolean> {
  try {
    // A string (given or returned) goes to the clipboard without an await first: browsers allow a write only during the click.
    const made = typeof props.value === "function" ? props.value() : props.value;
    return await copyText(typeof made === "string" ? made : await made);
  } catch {
    return false;
  }
}

async function copy(): Promise<void> {
  if (busy) return;
  busy = true;
  clearTimeout(timer);
  // Emptied first, so that the same result twice in a row is announced twice.
  state.value = "idle";
  const ok = await write();
  busy = false;
  state.value = ok ? "copied" : "failed";
  if (ok) emit("copied");
  else emit("failed");
  // A visible failure text stays: 1.5 s is too short to read it.
  if (!errorShown.value) timer = setTimeout(() => void (state.value = "idle"), 1500);
}
if (getCurrentScope() !== undefined) onScopeDispose(() => clearTimeout(timer));
</script>

<template>
  <span class="ui-copy-wrap">
    <button type="button" :class="['ui-copy', { 'ui-copy--text': text }]" :aria-label="name" :title="name" @click.stop="copy">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="state === 'copied' ? CHECK_ICON : COPY_ICON" /></svg>
      <span v-if="text">{{ text }}</span>
    </button>
    <span :class="errorShown ? 'ui-copy-error' : 'ui-sr'" role="status">{{ status }}</span>
  </span>
</template>
