<script setup lang="ts">
import { useSlots } from "vue";

import type { PageCrumb, PageDetailStatus, PageHeaderProps } from "./pages/pageHeader";
import PageFrame from "./pages/PageFrame.vue";

/**
 * A home or overview page: `UiPageHeader` and a responsive grid for the widgets in the default slot (one column on a phone,
 * as many 16 rem columns as fit above it; `UiStatCard`, `UiPageBlock`, `UiListWidget` or any card fits). `hero` makes it
 * a home page: the header becomes a tinted first screen with a large title, the main `action` under it and the
 * `highlight` slot beside it (what to carry on with). With no widgets `status="empty"` says so.
 * Layout and states only. Slots: `actions`, `meta`, `highlight`, `footer`, `link`, `loading`, `empty`, `error`.
 */
const props = defineProps<PageHeaderProps & { status: Exclude<PageDetailStatus, "gone">; error?: string | undefined; name?: string | undefined; hero?: boolean | undefined }>();
const emit = defineEmits<{ navigate: [crumb: PageCrumb]; retry: []; action: [] }>();
const slots = useSlots();
/** A function, not a `computed`: slots are not reactive, and one may appear after the first render. */
function passed(): string[] {
  return Object.keys(slots).filter((slot) => slot !== "default");
}
</script>

<template>
  <PageFrame v-bind="props" :skeleton="{ view: 'cards', rows: 6 }" @navigate="emit('navigate', $event)" @retry="emit('retry')" @action="emit('action')">
    <template v-for="slot in passed()" :key="slot" #[slot]="scope"><slot :name="slot" v-bind="scope ?? {}" /></template>
    <div class="ui-page__grid"><slot /></div>
  </PageFrame>
</template>
