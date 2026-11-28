<script setup lang="ts">
import { computed, useSlots } from "vue";

import type { PageCrumb, PageDetailStatus, PageHeaderProps } from "./pages/pageHeader";
import PageFrame from "./pages/PageFrame.vue";

/**
 * A list page: `UiPageHeader`, a `toolbar` slot (search, filters, saved views: `UiListToolbar` fits) and the list in
 * the default slot, which shows only when `status` is `ready`. `loading` shows a skeleton, `empty` says nothing is
 * there yet (`name` makes it "Start by adding {name}."; the toolbar stays so filters can be changed) and `error` shows
 * `error` text with a retry (`retry` event). Replace a state with the slot of the same name. Layout and states only:
 * the list engine (`useList`, `UiListView`) and the data stay in the app. Slots: `actions`, `footer`, `link`, `toolbar`, `loading`,
 * `empty`, `error`.
 */
const props = defineProps<PageHeaderProps & { status: Exclude<PageDetailStatus, "gone">; error?: string | undefined; name?: string | undefined }>();
const emit = defineEmits<{ navigate: [crumb: PageCrumb]; retry: [] }>();
const slots = useSlots();
const passed = computed(() => Object.keys(slots).filter((slot) => slot !== "default"));
</script>

<template>
  <PageFrame v-bind="props" @navigate="emit('navigate', $event)" @retry="emit('retry')">
    <template v-for="slot in passed" :key="slot" #[slot]="scope"><slot :name="slot" v-bind="scope ?? {}" /></template>
    <slot />
  </PageFrame>
</template>
