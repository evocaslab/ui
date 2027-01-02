<script setup lang="ts">
import "./shell/shell.css";

import { useTemplateRef } from "vue";
import { useFocusParkedWhileBusy } from "./shell/keepFocus";
import { useShellText } from "./shell/shellText";

/**
 * Covers a region while it works (saving, a long request): the content under it is `inert` (no focus, no clicks) and
 * `aria-busy`, and a visible message tells what is going on. Focus
 * that was in the region waits on the box and returns to its control afterwards. The polite `role="status"` region stays in the page (empty while idle)
 * and is filled when busy starts, so a screen reader that skips a region inserted together with its text still
 * announces it; the visible cover is `aria-hidden` to avoid a double reading. Use it for one region, not the whole
 * page; the message defaults to the shell's "Working…" text.
 */
const props = defineProps<{ busy: boolean; label?: string | undefined }>();
const box = useTemplateRef<HTMLElement>("box");
const content = useTemplateRef<HTMLElement>("content");
// `inert` would drop the focus to the page.
useFocusParkedWhileBusy(() => content.value, () => box.value, () => props.busy);
const text = useShellText();
</script>

<template>
  <div ref="box" class="ui-busy" :aria-busy="busy">
    <div ref="content" :inert="busy ? true : undefined"><slot /></div>
    <div v-if="busy" class="ui-busy__cover" aria-hidden="true"><span class="ui-busy__label">{{ label ?? text.working }}</span></div>
    <div class="ui-sr" role="status">{{ busy ? (label ?? text.working) : "" }}</div>
  </div>
</template>
