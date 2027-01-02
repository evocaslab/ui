<script setup lang="ts">
import "./pages.css";
import { useSlots } from "vue";

import UiPageHeader from "../UiPageHeader.vue";
import type { PageCrumb, PageDetailStatus, PageHeaderProps } from "./pageHeader";
import PageStates, { type PageSkeleton } from "./PageStates.vue";

/**
 * Internal: the shell every page template shares: header, an optional `toolbar` slot, the state placeholder for any
 * `status` other than `ready` (`skeleton` is the shape its loading placeholder takes), and the default slot once ready an optional `footer` slot (below every state) and an `overlay` slot (in every state: a dialog). Not exported.
 */
const props = defineProps<PageHeaderProps & { status: PageDetailStatus; error?: string | undefined; name?: string | undefined; emptyText?: string | undefined; hero?: boolean | undefined; skeleton?: PageSkeleton | undefined; emptyAction?: boolean | undefined }>();
const emit = defineEmits<{ navigate: [crumb: PageCrumb]; retry: []; action: [] }>();
const slots = useSlots();
/** One main action at a time: an empty page shows it in the empty state (in the header when the app draws that state itself), a failed one offers the retry. */
function headerAction(): PageHeaderProps["action"] {
  const shown = props.status === "ready" || props.status === "loading" || (props.status === "empty" && slots.empty !== undefined);
  return shown && props.emptyAction !== true ? props.action : undefined;
}
</script>

<template>
  <div class="ui-page" :aria-busy="status === 'loading' ? 'true' : undefined">
    <div :class="{ 'ui-page__hero': hero, 'ui-page__hero--split': hero && $slots.highlight && status === 'ready' }">
      <slot name="header">
        <UiPageHeader :title="title" :subtitle="subtitle" :crumbs="crumbs" :action="headerAction()" :help="help" :help-key="helpKey" :heading-level="headingLevel" @navigate="emit('navigate', $event)" @action="emit('action')">
          <template #actions><slot name="actions" /></template>
          <template v-if="$slots.meta" #meta><slot name="meta" /></template>
          <template v-if="$slots.link" #link="scope"><slot name="link" v-bind="scope" /></template>
        </UiPageHeader>
      </slot>
      <slot v-if="hero && status === 'ready'" name="highlight" />
    </div>
    <slot name="before-toolbar" />
    <div v-if="$slots.toolbar && (status === 'ready' || status === 'empty')" class="ui-page__toolbar"><slot name="toolbar" /></div>
    <div v-if="status === 'ready'" class="ui-page__body"><slot /></div>
    <PageStates v-else :status="status" :error="error" :name="name" :empty-text="emptyText" :skeleton="skeleton" :action="action" @retry="emit('retry')" @navigate="emit('navigate', $event)" @action="emit('action')">
      <template v-if="$slots.loading" #loading><slot name="loading" /></template>
      <template v-if="$slots.empty" #empty><slot name="empty" /></template>
      <template v-if="$slots.error" #error><slot name="error" /></template>
      <template v-if="$slots.forbidden" #forbidden><slot name="forbidden" /></template>
      <template v-if="$slots.gone" #gone><slot name="gone" /></template>
    </PageStates>
    <slot name="after-body" />
    <footer v-if="$slots.footer" class="ui-page__footer"><slot name="footer" /></footer>
    <slot name="overlay" />
  </div>
</template>
