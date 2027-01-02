<script setup lang="ts">
import { useFocusWhenRemoved } from "./shell/keepFocus";
import { ref, useId, useTemplateRef } from "vue";

import "./pages/pages.css";
import { isHelpClosed, isPlainClick, rememberHelpClosed } from "./pages/pageHeader";
import type { PageCrumb, PageHeaderProps } from "./pages/pageHeader";
import PageMainAction from "./pages/PageMainAction.vue";
import { usePageText } from "./pages/pageText";

/**
 * The top of a page: breadcrumbs, the `h1` title, a subtitle, an `actions` slot and per-route help. `crumbs` render as
 * an ordered list in a labelled `<nav>`; the last one is the current page (`aria-current="page"`, never a link).
 * Router-agnostic: a plain link emits `navigate` for a normal click, or the `link` slot (scoped `crumb`, `href`)
 * swaps in the router's own link. `help` adds a button (`aria-expanded`, `aria-controls`) that toggles a panel with a
 * summary and an optional docs link; with `helpKey` a closed panel stays closed on the next visit. The title is the
 * page's only `h1` (or `h2` with `headingLevel: 2`, for a detail pane shown beside a list); set the tab title with `usePageTitle`. The `icon` slot puts a decorative icon (hidden from
 * assistive tech) before the title and the `meta` slot a quiet line under the subtitle (a state badge, a date).
 * `action` is the page's one main action, drawn as the primary button before the `actions` slot: with `to` a link
 * that emits `navigate`, else a button that emits `action`.
 */
const props = defineProps<PageHeaderProps>();
const emit = defineEmits<{ navigate: [crumb: PageCrumb]; action: [] }>();
const text = usePageText();
const panelId = useId();
const open = ref(props.help !== undefined && (props.helpKey === undefined || !isHelpClosed(props.helpKey)));

// The main action goes once it is done (`Mark as ready`): the next control takes the focus.
const bar = useTemplateRef<HTMLElement>("bar");
useFocusWhenRemoved(() => props.action === undefined, () => bar.value);

function toggle(): void {
  open.value = !open.value;
  if (props.helpKey !== undefined) rememberHelpClosed(props.helpKey, !open.value);
}

function onClick(event: MouseEvent, crumb: PageCrumb): void {
  if (!isPlainClick(event)) return;
  event.preventDefault();
  emit("navigate", crumb);
}
</script>

<template>
  <header ref="bar" class="ui-page__header">
    <nav v-if="crumbs !== undefined && crumbs.length > 0" :aria-label="text.breadcrumbs">
      <ol class="ui-page__crumbs">
        <li v-for="(crumb, index) in crumbs" :key="index">
          <span v-if="index === crumbs.length - 1 || crumb.to === undefined" :aria-current="index === crumbs.length - 1 ? 'page' : undefined">{{ crumb.label }}</span>
          <slot v-else name="link" :crumb="crumb" :href="crumb.to">
            <a :href="crumb.to" @click="onClick($event, crumb)">{{ crumb.label }}</a>
          </slot>
        </li>
      </ol>
    </nav>
    <div class="ui-page__titlebar">
      <div class="ui-page__heading">
        <div class="ui-page__titleline">
          <span v-if="$slots.icon !== undefined" class="ui-page__icon" aria-hidden="true"><slot name="icon" /></span>
          <component :is="headingLevel === 2 ? 'h2' : 'h1'" class="ui-page__title">{{ title }}</component>
        </div>
        <p v-if="subtitle !== undefined" class="ui-page__subtitle">{{ subtitle }}</p>
        <div v-if="$slots.meta !== undefined" class="ui-page__meta"><slot name="meta" /></div>
      </div>
      <div class="ui-page__actions">
        <PageMainAction v-if="action !== undefined" :action="action" @navigate="emit('navigate', $event)" @action="emit('action')" />
        <slot name="actions" />
        <button
          v-if="help !== undefined"
          type="button"
          class="ui-page__help-btn"
          :aria-expanded="open"
          :aria-controls="panelId"
          @click="toggle"
        >
          {{ text.help }}
        </button>
      </div>
    </div>
    <div v-if="help !== undefined" :id="panelId" class="ui-page__help-panel" :hidden="!open">
      <p>{{ help.summary }}</p>
      <p v-if="help.href !== undefined"><a :href="help.href">{{ help.label ?? text.helpDocs }}</a></p>
    </div>
  </header>
</template>
