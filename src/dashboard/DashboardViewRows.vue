<script setup lang="ts" generic="R">
import { computed } from "vue";

import type { SavedView } from "../lists/savedViews";
import { useListWidget } from "../lists/useListWidget";
import UiListWidget from "../UiListWidget.vue";
import type { ViewListOptions } from "./dashboardViews";
import type { ViewTileShow } from "./viewTiles";

/** One tile of a view that exists: the list widget with the view's filter and sort. */
const props = defineProps<{ options: ViewListOptions<R>; title: string; view: SavedView; show: ViewTileShow }>();
const list = useListWidget(props.options.definition, {
  query: computed(() => props.view.query),
  top: computed(() => (props.show === "count" ? 0 : undefined)),
  source: props.options.source,
  ...(props.options.refresh === undefined ? {} : { refresh: props.options.refresh }),
});
// Only what the app gave: the widget's optional props do not take `undefined`.
const links = computed(() => ({
  ...(props.options.to === undefined ? {} : { to: props.options.to }),
  ...(props.options.navigate === undefined ? {} : { navigate: props.options.navigate }),
}));
</script>

<template>
  <UiListWidget :title="title" :list="list" v-bind="links" />
</template>
