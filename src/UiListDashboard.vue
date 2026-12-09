<script setup lang="ts">
import "./lists/lists.css";

/** A responsive grid of `UiListWidget`s; every widget reads the same list query, so the filters apply to all of them. */
defineProps<{ label: string }>();
</script>

<template>
  <section class="ui-list__dashboard" :aria-label="label"><slot /></section>
</template>
