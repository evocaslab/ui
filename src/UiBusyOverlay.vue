<script setup lang="ts">
import "./shell/shell.css";

import { useShellText } from "./shell/shellText";

/**
 * Covers a region while it works (saving, a long request): the content under it is `inert` (no focus, no clicks) and
 * `aria-busy`, and a visible message tells what is going on. The polite `role="status"` region stays in the page (empty while idle)
 * and is filled when busy starts, so a screen reader that skips a region inserted together with its text still
 * announces it; the visible cover is `aria-hidden` to avoid a double reading. Use it for one region, not the whole
 * page; the message defaults to the shell's "Working…" text.
 */
defineProps<{ busy: boolean; label?: string | undefined }>();
const text = useShellText();
</script>

<template>
  <div class="ui-busy" :aria-busy="busy">
    <div :inert="busy ? true : undefined"><slot /></div>
    <div v-if="busy" class="ui-busy__cover" aria-hidden="true"><span class="ui-busy__label">{{ label ?? text.working }}</span></div>
    <div class="ui-sr" role="status">{{ busy ? (label ?? text.working) : "" }}</div>
  </div>
</template>
