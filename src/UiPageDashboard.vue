<script setup lang="ts">
import { computed, useSlots } from "vue";

import type { PageCrumb, PageDetailStatus, PageHeaderProps } from "./pages/pageHeader";
import PageFrame from "./pages/PageFrame.vue";

/**
 * A dashboard page: `UiPageHeader` and a responsive grid for the widgets in the default slot (one column on a phone,
 * as many 16 rem columns as fit above it; `UiListWidget` or any card fits). With no widgets `status="empty"` says so.
 * Layout and states only. Slots: `actions`, `footer`, `link`, `loading`, `empty`, `error`.
 */
const props = defineProps<PageHeaderProps & { status: Exclude<PageDetailStatus, "gone">; error?: string | undefined; name?: string | undefined }>();
const emit = defineEmits<{ navigate: [crumb: PageCrumb]; retry: [] }>();
const slots = useSlots();
const passed = computed(() => Object.keys(slots).filter((slot) => slot !== "default"));
</script>

<template>
  <PageFrame v-bind="props" @navigate="emit('navigate', $event)" @retry="emit('retry')">
    <template v-for="slot in passed" :key="slot" #[slot]="scope"><slot :name="slot" v-bind="scope ?? {}" /></template>
    <div class="ui-page__grid"><slot /></div>
  </PageFrame>
</template>
