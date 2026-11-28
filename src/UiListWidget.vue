<script setup lang="ts">
import "./lists/lists.css";
import { computed } from "vue";

import type { ActiveFilter } from "./lists/listQuery";
import { fmt, useListText } from "./lists/listText";
import type { ListStatus } from "./lists/useList";
import UiListState from "./UiListState.vue";

/**
 * One dashboard widget: a titled box that shows the list's active filters, so a number is never read without them,
 * and the same loading and error states as the list. The widget body is the default slot.
 */
const props = defineProps<{ title: string; status?: ListStatus; active?: readonly ActiveFilter[] }>();
const emit = defineEmits<{ retry: [] }>();
const text = useListText();
const note = computed(() =>
  (props.active ?? []).length === 0 ? "" : fmt(text.widgetFilteredBy, { filters: (props.active ?? []).map((f) => `${f.label}: ${f.text}`).join("; ") }),
);
const body = computed(() => props.status === undefined || props.status === "ready" || props.status === "no-results" || props.status === "empty");
</script>

<template>
  <section class="ui-list__widget" :aria-label="title">
    <h3>{{ title }}</h3>
    <p v-if="note !== ''" class="ui-list__widget-note">{{ note }}</p>
    <slot v-if="body" />
    <UiListState v-else :status="status ?? 'ready'" @retry="emit('retry')" />
  </section>
</template>
