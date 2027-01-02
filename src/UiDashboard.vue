<script setup lang="ts">
import { computed, ref } from "vue";

import "./dashboard/dashboard.css";
import { gridFor, packRows, resolveLayout, type DashboardDefinition, type DashboardLayout, type WidgetSize } from "./dashboard/layout";
import { useRoom } from "./layouts/useRoom";
import { useShellText } from "./shell/shellText";

/**
 * A dashboard drawn from data: the app gives the widgets it allows (`definition`) and one slot per widget id (slot prop
 * `size`); `layout` is what a person saved, ids and sizes only, and without it the app's order is used. Rows are packed
 * to the dashboard's own width, so no row has a hole and the order on screen is the Tab order. A saved widget the app
 * does not know is left out with a note, never an error. It only draws: editing and saving are not part of it yet.
 */
const props = defineProps<{ definition: DashboardDefinition; label: string; layout?: DashboardLayout | undefined }>();
defineSlots<Record<string, (props: { size: WidgetSize }) => unknown>>();
const text = useShellText();
const root = ref<HTMLElement | null>(null);
const room = useRoom(root);

const resolved = computed(() => resolveLayout(props.definition, props.layout));
// One column until the box is measured: nothing can stick out.
const width = computed(() => room.value ?? 0);
const columns = computed(() => gridFor(width.value).columns);
const items = computed(() => {
  const spans = packRows(resolved.value.placed, width.value);
  return resolved.value.placed.map((placed, i) => ({ ...placed, span: spans[i] ?? 1 }));
});
</script>

<template>
  <div ref="root" class="ui-dashboard">
    <p v-if="resolved.unknown.length > 0" class="ui-dashboard__note" role="status">{{ text.dashboardUnknown }}</p>
    <ul class="ui-dashboard__grid" :aria-label="label" :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }">
      <li v-for="item in items" :key="item.widget.id" class="ui-dashboard__item" :data-widget="item.widget.id" :style="{ gridColumn: `span ${item.span}` }">
        <slot :name="item.widget.id" :size="item.size" />
      </li>
    </ul>
  </div>
</template>
