<script setup lang="ts">
import "./lists/lists.css";

import type { ViewMode } from "./lists/listPrefs";

/**
 * Placeholder with the shape of the list view that is loading (table rows, board lanes, or cards for every other view, an app view included), so the page does not
 * jump when the rows arrive. Decorative: the loading announcement comes from `UiListState`.
 */
withDefaults(defineProps<{ view?: ViewMode; rows?: number; columns?: number }>(), { view: "table", rows: 5, columns: 3 });
</script>

<template>
  <div :class="['ui-list__skeleton', `ui-list__skeleton--${view}`]" aria-hidden="true">
    <template v-if="view === 'table' || view === 'table+map'">
      <div v-for="row in rows" :key="row" class="ui-list__skeleton-row" :style="{ '--ui-skeleton-cols': columns }">
        <span v-for="column in columns" :key="column" class="ui-list__bone" />
      </div>
    </template>
    <template v-else-if="view === 'rows'">
      <div v-for="row in rows" :key="row" class="ui-list__skeleton-line">
        <span class="ui-list__bone" />
      </div>
    </template>
    <template v-else-if="view === 'board'">
      <div v-for="lane in Math.min(columns, 4)" :key="lane" class="ui-list__skeleton">
        <span class="ui-list__bone" />
        <span v-for="row in Math.ceil(rows / 2)" :key="row" class="ui-list__bone ui-list__bone--block" />
      </div>
    </template>
    <template v-else>
      <span v-for="row in rows" :key="row" class="ui-list__bone ui-list__bone--block" />
    </template>
  </div>
</template>
