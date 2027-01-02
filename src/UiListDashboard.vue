<script setup lang="ts">
import "./lists/lists.css";

/**
 * A responsive grid of `UiListWidget`s; every widget reads the same list query, so the filters apply to all of them.
 * Deprecated: use `UiDashboard`; this grid is removed in the next major version at the earliest.
 * @deprecated Use `UiDashboard`.
 */
defineProps<{ label: string }>();
</script>

<template>
  <section class="ui-list__dashboard" :aria-label="label"><slot /></section>
</template>
