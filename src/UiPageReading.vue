<script setup lang="ts">
import { computed, useSlots } from "vue";

import { UI_ICONS } from "./icons";
import { isPlainClick, type PageCrumb, type PageDetailStatus, type PageHeaderProps, type PageSection } from "./pages/pageHeader";
import PageFrame from "./pages/PageFrame.vue";
import { usePageText } from "./pages/pageText";

/**
 * A reading page (a lesson, a guide, an article): `UiPageHeader`, the text of the default slot at a readable measure
 * (class `ui-prose` styles its headings, lists, quotes, code and tables; `<div class="ui-prose__note">` is a tip), the
 * list of its `sections` and the way on. `sections` names the headings by their `id`: the list stays beside the text on
 * a wide screen and folds into "On this page" above it on a narrow one; a click moves the focus to the heading.
 * `next` is the page's main action at the end of the text and `previous` the quiet one; both emit `navigate`, as the
 * crumbs do. The same look without Vue: `static/pages.css`. Layout and states only. Slots: `actions`, `meta` (reading
 * time, date), `after` (between the text and the links), `footer`, `link`, `loading`, `empty`, `error`, `forbidden`, `gone`.
 *
 * Use instead of: a hand-built article page with its own measure, contents list and previous/next links.
 * Never combine with: the header's `action` and `next` on the same page: one main action.
 */
const props = defineProps<
  PageHeaderProps & {
    status: PageDetailStatus;
    error?: string | undefined;
    name?: string | undefined;
    sections?: readonly PageSection[] | undefined;
    previous?: PageCrumb | undefined;
    next?: PageCrumb | undefined;
  }
>();
const emit = defineEmits<{ navigate: [crumb: PageCrumb]; retry: []; action: [] }>();
const text = usePageText();
const slots = useSlots();
/** A function, not a `computed`: slots are not reactive, and one may appear after the first render. */
function passed(): string[] {
  return Object.keys(slots).filter((slot) => slot !== "default" && slot !== "after");
}
const listed = computed(() => (props.sections?.length ?? 0) > 0);
const frame = computed(() => {
  const { sections: _sections, previous: _previous, next: _next, ...rest } = props;
  return rest;
});

/** The hash may be the router's, so the link moves the view and the focus itself. */
function go(event: MouseEvent, id: string): void {
  const target = document.getElementById(id);
  if (!isPlainClick(event) || target === null) return;
  event.preventDefault();
  if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
  target.scrollIntoView?.({ block: "start" });
  target.focus({ preventScroll: true });
}

function leave(event: MouseEvent, crumb: PageCrumb): void {
  if (!isPlainClick(event)) return;
  event.preventDefault();
  emit("navigate", crumb);
}
</script>

<template>
  <PageFrame v-bind="frame" :skeleton="{ view: 'table', rows: 8, columns: 1 }" @navigate="emit('navigate', $event)" @retry="emit('retry')" @action="emit('action')">
    <template v-for="slot in passed()" :key="slot" #[slot]="scope"><slot :name="slot" v-bind="scope ?? {}" /></template>
    <div class="ui-page__reading" :class="{ 'ui-page__reading--toc': listed }">
      <details v-if="listed" class="ui-page__toc-fold">
        <summary>{{ text.sections }}</summary>
        <ul>
          <li v-for="section in sections" :key="section.id"><a :href="`#${section.id}`" @click="go($event, section.id)">{{ section.label }}</a></li>
        </ul>
      </details>
      <nav v-if="listed" class="ui-page__toc" :aria-label="`${text.sections}: ${title}`">
        <p class="ui-page__toc-title" aria-hidden="true">{{ text.sections }}</p>
        <ul>
          <li v-for="section in sections" :key="section.id"><a class="ui-page__toc-link" :href="`#${section.id}`" @click="go($event, section.id)">{{ section.label }}</a></li>
        </ul>
      </nav>
      <article class="ui-page__article">
        <div class="ui-prose"><slot /></div>
        <slot name="after" />
        <nav v-if="previous !== undefined || next !== undefined" class="ui-page__pager" :aria-label="[previous && text.previous, next && text.next].filter(Boolean).join(', ')">
          <a v-if="previous !== undefined" :href="previous.to" rel="prev" @click="leave($event, previous)">
            <span class="ui-page__pager-label">{{ text.previous }}</span>
            <span class="ui-page__pager-title">{{ previous.label }}</span>
          </a>
          <a v-if="next !== undefined" class="ui-page__pager-next" :href="next.to" rel="next" @click="leave($event, next)">
            <span class="ui-page__pager-label">{{ text.next }}</span>
            <span class="ui-page__pager-title">{{ next.label }}</span>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="UI_ICONS.forward" /></svg>
          </a>
        </nav>
      </article>
    </div>
  </PageFrame>
</template>
