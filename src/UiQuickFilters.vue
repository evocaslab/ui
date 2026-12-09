<script setup lang="ts" generic="R">
import "./lists/lists.css";

import type { List } from "./lists/useList";
import { useListText } from "./lists/listText";
import UiHelpHint from "./UiHelpHint.vue";

/**
 * One-click chips for the quick filters a list definition names (`quickFilters`: "Mine", "Failed", "Needs review").
 * Each chip is a toggle button (`aria-pressed`) with its row count from `list.quickCounts`; a click sets the filters
 * it stands for and a second click clears them. `UiListToolbar` shows it in its find group; it also stands alone.
 * A quick filter with `help` gets an info button (`UiHelpHint`) right after its chip.
 * Renders nothing when the definition has no quick filters.
 */
defineProps<{ list: List<R> }>();
const text = useListText();
</script>

<template>
  <div v-if="(list.definition.quickFilters ?? []).length > 0" class="ui-list__quick" role="group" :aria-label="text.quickFilters" data-testid="quick-filters">
    <template v-for="quick in list.definition.quickFilters" :key="quick.key">
      <button
        type="button"
        class="ui-list__btn"
        :aria-pressed="list.quickActive(quick.key)"
        :data-testid="`quick-${quick.key}`"
        @click="list.toggleQuick(quick.key)"
      >
        {{ quick.label }}<template v-if="list.quickCounts.value[quick.key] !== undefined"> ({{ list.quickCounts.value[quick.key] }})</template>
      </button>
      <UiHelpHint v-if="quick.help" :text="quick.help" :about="quick.label" class="ui-list__quick-help" />
    </template>
  </div>
</template>
