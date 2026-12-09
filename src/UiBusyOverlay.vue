<script setup lang="ts">
import "./shell/shell.css";

import { useShellText } from "./shell/shellText";

/**
 * Covers a region while it works (saving, a long request): the content under it is `inert` (no focus, no clicks) and
 * `aria-busy`, and a visible message with a polite status tells what is going on. Use it for one region, not the whole
 * page; the message defaults to the shell's "Working…" text.
 */
defineProps<{ busy: boolean; label?: string | undefined }>();
const text = useShellText();
</script>

<template>
  <div class="ui-busy" :aria-busy="busy">
    <div :inert="busy ? true : undefined"><slot /></div>
    <div v-if="busy" class="ui-busy__cover" role="status">{{ label ?? text.working }}</div>
  </div>
</template>
