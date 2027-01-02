<script setup lang="ts">
import "./lists/lists.css";
import "./lists/listWidget.css";
import { computed, inject, useTemplateRef } from "vue";
import { RouterLink, routerKey, type RouteLocationRaw } from "vue-router";

import type { ActiveFilter } from "./lists/listQuery";
import type { ListStatus } from "./lists/listSource";
import { fmt, useListText } from "./lists/listText";
import type { ListWidget } from "./lists/useListWidget";
import { isPlainClick } from "./pages/pageHeader";
import { useFocusAfterChange } from "./shell/keepFocus";
import { uiRelativeTimeDefaultsKey, useNow } from "./shell/relativeTime";
import UiListState from "./UiListState.vue";

/**
 * One dashboard widget: a titled box that shows the list's active filters, so a number is never read without them,
 * and the same loading and error states as the list. Give it a list (`:list` from `useListWidget`) and it shows the
 * top rows, the total for the filter and, with `:to` (the full page's route), one link that opens the page with the
 * same filter and sort. A row is a link when the definition has `rowHref`; the browser follows it, or `navigate` takes a
 * plain click (a router push). Loading keeps the height of the rows; a failed load shows the error with Retry (the
 * widget's `refresh`, and `retry` is emitted) inside this widget only; after a failed refresh the old rows stay, with
 * the time they are from. The default slot replaces the rows (a chart, a figure). Without `list` the slot is the whole
 * body, and `status` and `active` say what the widget shows.
 */
const props = defineProps<{
  title: string;
  status?: ListStatus;
  active?: readonly ActiveFilter[];
  list?: ListWidget;
  to?: RouteLocationRaw;
  emptyText?: string;
  navigate?: (href: string) => void;
}>();
const emit = defineEmits<{ retry: [] }>();
const text = useListText();
const active = computed(() => props.list?.active.value ?? props.active ?? []);
const note = computed(() =>
  active.value.length === 0 ? "" : fmt(text.widgetFilteredBy, { filters: active.value.map((f) => (f.text === "" ? f.label : `${f.label}: ${f.text}`)).join("; ") }),
);
const body = computed(() => props.status === undefined || props.status === "ready" || props.status === "no-results" || props.status === "empty");

const router = inject(routerKey, null);
const page = computed(() => {
  if (props.list === undefined || props.to === undefined || router === null) return undefined;
  const { path, query, hash } = router.resolve(props.to);
  return { path, hash, query: props.list.pageQuery(query) };
});
const total = computed(() => props.list?.total.value);
// An empty result keeps the link (the page is where a filter is loosened), but "View all 0" would promise nothing.
const viewAll = computed(() => ((total.value ?? 0) === 0 ? text.widgetViewList : fmt(text.widgetViewAll, { n: total.value ?? 0 })));

const times = inject(uiRelativeTimeDefaultsKey, {});
const now = useNow();
/** "14:05", with the day when that is not today. */
function clock(at: Date): string {
  const locale = times.locale ?? (typeof document === "undefined" ? undefined : document.documentElement.lang || undefined);
  const zone = times.timeZone === undefined ? {} : { timeZone: times.timeZone };
  const isToday = at.toLocaleDateString("en", zone) === new Date(now.value).toLocaleDateString("en", zone);
  return at.toLocaleString(locale, { ...zone, ...(isToday ? {} : { day: "numeric", month: "short" }), hour: "2-digit", minute: "2-digit" });
}
const updated = computed(() => {
  const at = props.list?.updatedAt.value ?? null;
  return at === null || props.list?.stale.value === true || props.list?.status.value !== "ready" ? "" : fmt(text.widgetUpdated, { time: clock(at) });
});
const outdated = computed(() => {
  if (props.list?.stale.value !== true) return "";
  const at = props.list.updatedAt.value;
  return at === null ? text.stale : fmt(text.widgetNotUpdated, { time: clock(at) });
});

// Retry goes away with the notice: the focus moves to the widget's title, not to the top of the page.
const heading = useTemplateRef<HTMLElement>("heading");
const notice = useTemplateRef<HTMLElement>("notice");
useFocusAfterChange(outdated, () => notice.value, () => heading.value);

function retry(): void {
  void props.list?.refresh();
  emit("retry");
}

function onRow(event: MouseEvent, href: string): void {
  if (props.navigate === undefined || !isPlainClick(event)) return;
  event.preventDefault();
  props.navigate(href);
}
</script>

<template>
  <section v-if="list === undefined" class="ui-list__widget" :aria-label="title">
    <h3>{{ title }}</h3>
    <p v-if="note !== ''" class="ui-list__widget-note">{{ note }}</p>
    <slot v-if="body" />
    <UiListState v-else :status="status ?? 'ready'" @retry="emit('retry')" />
  </section>
  <section v-else class="ui-list__widget ui-list-widget" :aria-label="title">
    <div class="ui-list-widget__head">
      <h3 ref="heading" tabindex="-1">{{ title }}</h3>
      <p v-if="total !== undefined" class="ui-list-widget__total" data-widget-total>
        <span aria-hidden="true">{{ total }}</span><span class="ui-list__sr">{{ fmt(text.widgetTotal, { n: total }) }}</span>
      </p>
      <span v-else-if="list.status.value === 'loading'" class="ui-list__bone ui-list-widget__total-bone" aria-hidden="true" />
    </div>
    <p v-if="note !== ''" class="ui-list__widget-note">{{ note }}</p>
    <div ref="notice" class="ui-list-widget__notice">
      <p role="status">{{ outdated }}</p>
      <button v-if="outdated !== ''" type="button" class="ui-list__btn" @click="retry">{{ list.refreshing.value ? text.refreshing : text.retry }}</button>
    </div>
    <div class="ui-list-widget__body">
      <UiListState :status="list.status.value" :error="list.error.value" :empty-text="emptyText ?? text.widgetEmpty" @retry="retry">
        <template #loading>
          <span class="ui-list__sr">{{ text.loading }}</span>
          <div class="ui-list-widget__rows" aria-hidden="true">
            <div v-for="row in list.top.value" :key="row" class="ui-list-widget__row"><span class="ui-list__bone" /></div>
          </div>
        </template>
        <slot>
          <ul v-if="list.rows.value.length > 0" class="ui-list-widget__rows">
            <li v-for="row in list.rows.value" :key="row.id">
              <component :is="row.href === undefined ? 'div' : 'a'" :href="row.href" class="ui-list-widget__row" @click="row.href !== undefined && onRow($event, row.href)">
                <span class="ui-list-widget__name" :title="row.name">{{ row.name }}</span>
                <span v-if="row.fields.length > 0" class="ui-list-widget__fields">
                  <span v-for="field in row.fields" :key="field.key" class="ui-list-widget__field" :title="field.text"><span class="ui-list__sr">{{ field.label }}: </span>{{ field.text }}</span>
                </span>
              </component>
            </li>
          </ul>
        </slot>
      </UiListState>
    </div>
    <div v-if="page !== undefined || updated !== ''" class="ui-list-widget__foot">
      <RouterLink v-if="page !== undefined" :to="page" class="ui-list-widget__all" :aria-label="`${viewAll}, ${title}`">{{ viewAll }}</RouterLink>
      <span v-if="updated !== ''" class="ui-list-widget__updated">{{ updated }}</span>
    </div>
  </section>
</template>
