<script setup lang="ts">
import "./pages.css";
import UiPageHeader from "../UiPageHeader.vue";
import type { PageCrumb, PageDetailStatus, PageHeaderProps } from "./pageHeader";
import PageStates from "./PageStates.vue";

/**
 * Internal: the shell every page template shares: header, an optional `toolbar` slot, the state placeholder for any
 * `status` other than `ready`, and the default slot once ready an optional `footer` slot (below every state) and an `overlay` slot (in every state: a dialog). Not exported.
 */
defineProps<PageHeaderProps & { status: PageDetailStatus; error?: string | undefined; name?: string | undefined }>();
const emit = defineEmits<{ navigate: [crumb: PageCrumb]; retry: [] }>();
</script>

<template>
  <div class="ui-page" :aria-busy="status === 'loading' ? 'true' : undefined">
    <slot name="header">
      <UiPageHeader :title="title" :subtitle="subtitle" :crumbs="crumbs" :help="help" :help-key="helpKey" @navigate="emit('navigate', $event)">
        <template #actions><slot name="actions" /></template>
        <template v-if="$slots.link" #link="scope"><slot name="link" v-bind="scope" /></template>
      </UiPageHeader>
    </slot>
    <slot name="before-toolbar" />
    <div v-if="$slots.toolbar && (status === 'ready' || status === 'empty')" class="ui-page__toolbar"><slot name="toolbar" /></div>
    <div v-if="status === 'ready'" class="ui-page__body"><slot /></div>
    <PageStates v-else :status="status" :error="error" :name="name" @retry="emit('retry')">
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
