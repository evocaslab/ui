<script setup lang="ts">
import { computed, useSlots } from "vue";

import type { PageCrumb, PageDetailStatus, PageHeaderProps } from "./pages/pageHeader";
import PageFrame from "./pages/PageFrame.vue";

/**
 * A form page: `UiPageHeader`, the fields in the default slot inside a `<form>` and a sticky action bar (`actions-bar`
 * slot, scoped `busy`) that stays in view on a long form. Enter in a field emits `submit` (the form is not sent to the
 * server). While `busy` the fields are disabled and the form is `aria-busy`; the bar's buttons are yours to disable
 * from the slot's `busy`. The header's own `actions` slot is separate. Pair it with `useUnsavedGuard`. Layout and
 * states only. Slots: `actions`, `footer`, `link`, `actions-bar`, `loading`, `empty`, `error`, `gone`.
 */
const props = defineProps<PageHeaderProps & { status: PageDetailStatus; busy?: boolean; error?: string | undefined; name?: string | undefined }>();
const emit = defineEmits<{ navigate: [crumb: PageCrumb]; retry: []; submit: [] }>();
const slots = useSlots();
const passed = computed(() => Object.keys(slots).filter((slot) => slot !== "default" && slot !== "actions-bar"));
const frame = computed(() => {
  const { busy: _busy, ...rest } = props;
  return rest;
});
</script>

<template>
  <PageFrame v-bind="frame" @navigate="emit('navigate', $event)" @retry="emit('retry')">
    <template v-for="slot in passed" :key="slot" #[slot]="scope"><slot :name="slot" v-bind="scope ?? {}" /></template>
    <form class="ui-page__form" :aria-busy="busy ? 'true' : undefined" @submit.prevent="emit('submit')">
      <fieldset class="ui-page__fields" :disabled="busy">
        <slot />
      </fieldset>
      <div v-if="$slots['actions-bar']" class="ui-page__actionbar"><slot name="actions-bar" :busy="busy ?? false" /></div>
    </form>
  </PageFrame>
</template>
