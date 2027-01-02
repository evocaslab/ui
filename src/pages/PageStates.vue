<script lang="ts">
import type { ViewMode } from "../lists/listPrefs";

/** The shape of the loading placeholder, close to the content it stands for so the page does not jump. */
export interface PageSkeleton {
  view: ViewMode;
  rows: number;
  columns?: number;
}
</script>

<script setup lang="ts">
import "../lists/lists.css";
import "./pages.css";
import { computed } from "vue";

import { vSaid } from "../shell/announce";
import { useUiIcons, type UiIconName } from "../icons";
import { fmt } from "../lists/listText";
import UiActionButton from "../UiActionButton.vue";
import UiListSkeleton from "../UiListSkeleton.vue";
import type { PageAction, PageCrumb, PageDetailStatus } from "./pageHeader";
import PageMainAction from "./PageMainAction.vue";
import { usePageText } from "./pageText";

/**
 * Internal: what a page template shows instead of its content while `status` is not `ready`: an icon, what happened and
 * one next step (an empty page offers its main `action`, an error a retry). Loading reuses the list skeleton in the
 * shape of `skeleton`; each state has a slot of the same name to replace it. Not exported.
 */
const props = defineProps<{ status: PageDetailStatus; error?: string | undefined; name?: string | undefined; emptyText?: string | undefined; action?: PageAction | undefined; skeleton?: PageSkeleton | undefined }>();
const emit = defineEmits<{ retry: []; navigate: [crumb: PageCrumb]; action: [] }>();
const text = usePageText();
const resolve = useUiIcons();
const empty = computed(() => props.emptyText ?? (props.name === undefined ? text.empty : fmt(text.emptyNamed, { name: props.name })));
const gone = computed(() => (props.name === undefined ? text.gone : fmt(text.goneNamed, { name: props.name })));

const ICONS: Partial<Record<PageDetailStatus, UiIconName>> = { empty: "empty", error: "error", forbidden: "security", gone: "search" };
const icon = computed(() => resolve(ICONS[props.status]));
/** An alert is read when it appears; the other states are said through the shared region (`v-said`). */
const alerts = computed(() => props.status === "error" || props.status === "forbidden");
</script>

<template>
  <div v-if="status === 'loading'" class="ui-page__state ui-page__state--loading" v-said role="status" aria-live="off" aria-busy="true">
    <slot name="loading">
      <span class="ui-list__sr">{{ text.loading }}</span>
      <UiListSkeleton v-bind="skeleton" />
    </slot>
  </div>
  <div v-else-if="status !== 'ready'" v-said class="ui-page__state" :role="alerts ? 'alert' : 'status'" :aria-live="alerts ? undefined : 'off'">
    <slot :name="status">
      <span v-if="icon !== ''" class="ui-page__state-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path :d="icon" /></svg></span>
      <template v-if="status === 'error'">
        <p class="ui-page__state-title">{{ error ?? text.error }}</p>
        <UiActionButton variant="primary" icon="refresh" @click="emit('retry')">{{ text.retry }}</UiActionButton>
      </template>
      <template v-else-if="status === 'empty'">
        <p class="ui-page__state-title">{{ empty }}</p>
        <PageMainAction v-if="action !== undefined" :action="action" @navigate="emit('navigate', $event)" @action="emit('action')" />
      </template>
      <template v-else>
        <p class="ui-page__state-title">{{ status === "gone" ? gone : text.forbidden }}</p>
        <p>{{ status === "gone" ? text.goneBody : text.forbiddenBody }}</p>
      </template>
    </slot>
  </div>
</template>
