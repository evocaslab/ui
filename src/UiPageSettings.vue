<script setup lang="ts">
import { computed, useId, useSlots } from "vue";

import type { PageCrumb, PageDetailStatus, PageHeaderProps, PageSection } from "./pages/pageHeader";
import PageFrame from "./pages/PageFrame.vue";
import { usePageText } from "./pages/pageText";

/**
 * A settings page: `UiPageHeader`, an "On this page" list of `sections` (anchor links that scroll to and focus the
 * section) and each section in a `<section>` labelled by its heading. Fill section `id` through the slot
 * `section-<id>`; a section may carry a `description` and an `icon` (an MDI path, drawn in the list and on the heading,
 * hidden from screen readers). Layout and states only. One saving rule per page: build the
 * sections from `UiSettingsCard` (autosave on change with a visible "Saved", or one explicit Save for a secret); for a
 * long form that saves as a whole set `dirty` instead, which shows an "Unsaved changes" bar with Save and Discard
 * (events `save`, `discard`). The cards of a section sit in two columns above 1000 px; the section list wraps long
 * labels instead of cutting them. Slots: `actions`, `footer`, `link`,
 * `section-<id>`, `loading`, `empty`, `error`.
 *
 * Use instead of: a hand-built settings page with its own section list and headings.
 * Never combine with: `dirty` and `UiSettingsCard` saving on the same page: one saving rule per page (cards that save themselves, or the `dirty` bar for the whole page).
 */
const props = defineProps<PageHeaderProps & { status: Exclude<PageDetailStatus, "gone">; sections: readonly PageSection[]; error?: string | undefined; name?: string | undefined; dirty?: boolean }>();
const emit = defineEmits<{ navigate: [crumb: PageCrumb]; retry: []; action: []; save: []; discard: [] }>();
const text = usePageText();
const base = useId();
const slots = useSlots();
/** A function, not a `computed`: slots are not reactive, and one may appear after the first render. */
function passed(): string[] {
  return Object.keys(slots).filter((slot) => !slot.startsWith("section-") && slot !== "default");
}
const frame = computed(() => {
  const { sections: _sections, dirty: _dirty, ...rest } = props;
  return rest;
});

function go(event: MouseEvent, id: string): void {
  event.preventDefault();
  const target = document.getElementById(`${base}-${id}`);
  if (target === null) return;
  target.scrollIntoView?.({ block: "start" });
  target.focus();
}
</script>

<template>
  <PageFrame v-bind="frame" @navigate="emit('navigate', $event)" @retry="emit('retry')" @action="emit('action')">
    <template v-for="slot in passed()" :key="slot" #[slot]="scope"><slot :name="slot" v-bind="scope ?? {}" /></template>
    <div class="ui-page__settings">
      <nav class="ui-page__sections" :aria-label="text.sections">
        <ul>
          <li v-for="section in sections" :key="section.id"><a :href="`#${base}-${section.id}`" @click="go($event, section.id)"><svg v-if="section.icon" class="ui-page__section-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="section.icon" fill="currentColor" /></svg>{{ section.label }}</a></li>
        </ul>
      </nav>
      <div>
        <section
          v-for="section in sections"
          :id="`${base}-${section.id}`"
          :key="section.id"
          class="ui-page__section"
          tabindex="-1"
          :aria-labelledby="`${base}-${section.id}-h`"
        >
          <h2 :id="`${base}-${section.id}-h`" class="ui-page__section-title">
            <svg v-if="section.icon" class="ui-page__section-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="section.icon" fill="currentColor" /></svg>{{ section.label }}
          </h2>
          <p v-if="section.description !== undefined" class="ui-page__section-note">{{ section.description }}</p>
          <div class="ui-page__cards"><slot :name="`section-${section.id}`" /></div>
        </section>
      </div>
    </div>
    <div v-if="dirty" class="ui-page__actionbar" role="group" :aria-label="text.unsaved">
      <span role="status">{{ text.unsaved }}</span>
      <button type="button" @click="emit('discard')">{{ text.discard }}</button>
      <button type="button" @click="emit('save')">{{ text.save }}</button>
    </div>
  </PageFrame>
</template>
