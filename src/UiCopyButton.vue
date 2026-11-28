<script setup lang="ts">
import { computed, getCurrentScope, onScopeDispose, ref } from "vue";

import "./shell/shell.css";
import { copyText } from "./shell/clipboard";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";

const COPY_ICON = "M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1Zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Zm0 16H8V7h11v14Z";
const CHECK_ICON = "M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2Z";

/**
 * An icon button that copies `value` (a token, a URL, an id). `label` names what is copied and the button reads "Copy
 * <label>"; afterwards a polite status says "Copied" (or why not) and the icon shows a check for 1.5 s. At least 44 px.
 */
const props = defineProps<{ value: string; label: string }>();
const emit = defineEmits<{ copied: []; failed: [] }>();
const text = useShellText();
const state = ref<"idle" | "copied" | "failed">("idle");
let timer: ReturnType<typeof setTimeout> | undefined;
const name = computed(() => fmt(text.copy, { n: props.label }));
const status = computed(() => ({ idle: "", copied: text.copied, failed: text.copyFailed })[state.value]);

async function copy(): Promise<void> {
  const ok = await copyText(props.value);
  state.value = ok ? "copied" : "failed";
  if (ok) emit("copied");
  else emit("failed");
  clearTimeout(timer);
  timer = setTimeout(() => void (state.value = "idle"), 1500);
}
if (getCurrentScope() !== undefined) onScopeDispose(() => clearTimeout(timer));
</script>

<template>
  <span class="ui-copy-wrap">
    <button type="button" class="ui-copy" :aria-label="name" :title="name" @click.stop="copy">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="state === 'copied' ? CHECK_ICON : COPY_ICON" /></svg>
    </button>
    <span class="ui-sr" role="status">{{ status }}</span>
  </span>
</template>
