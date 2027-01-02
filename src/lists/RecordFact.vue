<script setup lang="ts">
import { ICON_BUSY, ICON_CHECK, ICON_DOT, ICON_ERROR, ICON_WARNING } from "../activity/icons";
import type { StatusTone } from "../activity/statusBar";
import { useListText } from "./listText";

/** One fact's value: plain text, a chip per tag, a badge with the tone's icon, or the word for an empty value. */
defineProps<{ texts: readonly string[]; isTags: boolean; tone: StatusTone | undefined }>();
const text = useListText();
const TONE_ICON: Record<StatusTone, string> = { neutral: ICON_DOT, busy: ICON_BUSY, ok: ICON_CHECK, warning: ICON_WARNING, error: ICON_ERROR };
</script>

<template>
  <span v-if="texts.length === 0" class="ui-facts__none">{{ text.filterNone }}</span>
  <span v-else-if="isTags" class="ui-facts__tags"><span v-for="tag in texts" :key="tag" class="ui-badge">{{ tag }}</span></span>
  <span v-else-if="tone" class="ui-badge ui-facts__tone" :data-tone="tone">
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="TONE_ICON[tone]" /></svg>{{ texts[0] }}
  </span>
  <template v-else>{{ texts[0] }}</template>
</template>
