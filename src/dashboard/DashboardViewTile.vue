<script setup lang="ts">
import { computed } from "vue";

import { fmt, useListText } from "../lists/listText";
import { useSavedViews } from "../lists/savedViews";
import UiListWidget from "../UiListWidget.vue";
import DashboardViewRows from "./DashboardViewRows.vue";
import type { ViewListOptions } from "./dashboardViews";
import type { DashboardViewList, ViewTileShow } from "./viewTiles";

/** A saved view on a dashboard. The rows are asked for only once the view is read, so never without its filter. */
const props = defineProps<{ list: DashboardViewList & { options: ViewListOptions<never> }; name: string; show: ViewTileShow }>();
const text = useListText();
const views = useSavedViews(props.list.id, props.list.options.store);
const view = computed(() => views.views.value.find((candidate) => candidate.name === props.name));
const title = computed(() => `${props.list.label}: ${props.name}`);
</script>

<template>
  <DashboardViewRows v-if="view !== undefined" :key="show" :options="list.options" :title="title" :view="view" :show="show" />
  <UiListWidget v-else-if="!views.ready.value" :title="title" :status="views.error.value === null ? 'loading' : 'error'" />
  <section v-else class="ui-list__widget" :aria-label="title">
    <h3>{{ title }}</h3>
    <p role="status">{{ fmt(text.widgetViewGone, { n: name }) }}</p>
  </section>
</template>
