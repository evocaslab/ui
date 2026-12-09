<script setup lang="ts">
import { computed } from "vue";

import { flagDrawing } from "./flags";

/** Internal: the decorative flag of a locale option (`aria-hidden`; the text name always stays beside it). */
const props = defineProps<{ region: string | undefined }>();
const drawing = computed(() => flagDrawing(props.region));
</script>

<template>
  <svg
    v-if="drawing"
    class="ui-choice__flag"
    :viewBox="`0 0 ${drawing.w} ${drawing.h}`"
    preserveAspectRatio="none"
    aria-hidden="true"
    focusable="false"
  >
    <rect v-for="(rect, i) in drawing.rects" :key="`r${i}`" :x="rect.x" :y="rect.y" :width="rect.w" :height="rect.h" :fill="rect.fill" />
    <path v-for="(path, i) in drawing.paths" :key="`p${i}`" :d="path.d" :fill="path.fill ?? 'none'" :stroke="path.stroke" :stroke-width="path.strokeWidth" />
  </svg>
</template>
