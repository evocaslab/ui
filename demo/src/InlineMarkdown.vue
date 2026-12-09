<script setup lang="ts">
/** A line of inline Markdown (changelog entries, rationale records) as elements, never as HTML. */
import { UiExternalLink } from "@evocaslab/ui";
import { inline } from "../changelog";

defineProps<{ text: string }>();
</script>

<template>
  <template v-for="(piece, at) in inline(text)" :key="at">
    <code v-if="piece.kind === 'code'">{{ piece.text }}</code>
    <strong v-else-if="piece.kind === 'strong'">{{ piece.text }}</strong>
    <UiExternalLink v-else-if="piece.kind === 'link'" :href="piece.href">{{ piece.text }}</UiExternalLink>
    <template v-else>{{ piece.text }}</template>
  </template>
</template>
