<script setup lang="ts">
import { useSlots } from "vue";

import type { PageCrumb, PageDetailStatus, PageHeaderProps } from "./pages/pageHeader";
import PageFrame from "./pages/PageFrame.vue";

/**
 * A detail page: `UiPageHeader`, the record in the default slot and an optional `aside` slot beside it (below on a
 * phone; build both from `UiPageBlock`, facts as a `<dl class="ui-page__facts">`). Besides loading, empty and error it has `gone`: the record does not exist or was deleted ("This {name} was
 * not found."); replace it with the `gone` slot, e.g. a link back to the list. Pass `headingLevel: 2` when shown beside a list so the page keeps one `h1`. Layout and states only. Slots: `actions`, `meta`, `footer`,
 * `link`, `aside`, `loading`, `empty`, `error`, `gone`.
 */
const props = defineProps<PageHeaderProps & { status: PageDetailStatus; error?: string | undefined; name?: string | undefined }>();
const emit = defineEmits<{ navigate: [crumb: PageCrumb]; retry: []; action: [] }>();
const slots = useSlots();
/** A function, not a `computed`: slots are not reactive, and one may appear after the first render. */
function passed(): string[] {
  return Object.keys(slots).filter((slot) => slot !== "default" && slot !== "aside");
}
</script>

<template>
  <PageFrame v-bind="props" @navigate="emit('navigate', $event)" @retry="emit('retry')" @action="emit('action')">
    <template v-for="slot in passed()" :key="slot" #[slot]="scope"><slot :name="slot" v-bind="scope ?? {}" /></template>
    <div class="ui-page__layout" :class="{ 'ui-page__layout--aside': $slots.aside }">
      <div class="ui-page__main"><slot /></div>
      <aside v-if="$slots.aside" class="ui-page__aside"><slot name="aside" /></aside>
    </div>
  </PageFrame>
</template>
