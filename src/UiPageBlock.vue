<script setup lang="ts">
import { useId } from "vue";

import "./pages/pages.css";
import { isPlainClick, type PageCrumb } from "./pages/pageHeader";

/**
 * One titled card of a page template: a heading, an optional `description`, an optional `more` link ("All jobs", emits
 * `navigate`) and the content. In the grid of
 * `UiPageDashboard`, `:span="2"` takes two columns on a wide screen and `span="row"` the whole row. Two layouts for its content come with
 * it as classes: `<ul class="ui-page__rows">` with `ui-page__row` links (`-row-text`, `-row-title`, `-row-note`,
 * `-row-end`) runs edge to edge, and `<dl class="ui-page__facts">` lists a record's facts, each pair in a `<div>`. The
 * heading is an `h2` that labels the section. Slots: default and `head` (beside the title: a badge, a small button).
 *
 * Use instead of: a hand-built card with its own padding, border and heading size.
 * Never combine with: another card inside it; for a setting that saves itself use `UiSettingsCard`, for one figure `UiStatCard`.
 */
defineProps<{ title: string; description?: string | undefined; more?: PageCrumb | undefined; span?: 2 | "row" | undefined }>();
const emit = defineEmits<{ navigate: [crumb: PageCrumb] }>();
const id = useId();

function onClick(event: MouseEvent, crumb: PageCrumb): void {
  if (!isPlainClick(event)) return;
  event.preventDefault();
  emit("navigate", crumb);
}
</script>

<template>
  <section class="ui-card ui-page__block" :class="{ 'ui-page__block--two': span === 2, 'ui-page__block--row': span === 'row' }" :aria-labelledby="id">
    <div class="ui-page__block-head">
      <h2 :id="id" class="ui-page__block-title">{{ title }}</h2>
      <slot name="head" />
      <a v-if="more !== undefined" class="ui-page__more" :href="more.to" @click="onClick($event, more)">{{ more.label }}</a>
      <p v-if="description !== undefined" class="ui-page__block-note">{{ description }}</p>
    </div>
    <slot />
  </section>
</template>
