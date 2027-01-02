<script setup lang="ts">
import { held, useFocusWhenRemoved } from "./shell/keepFocus";
import "./auditLog.css";
import { computed, useTemplateRef } from "vue";

import type { AuditEntry, AuditLog } from "./lists/auditLog";
import type { ListColumn } from "./lists/listDefinition";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";
import UiListToolbar from "./UiListToolbar.vue";
import UiListView from "./UiListView.vue";

/**
 * The activity log every app shares: who did what to which item, and when, newest first. Built on the list parts:
 * `UiListToolbar` (search and the filters panel), `UiListView` (the table, the loading, empty and error states, and a
 * details disclosure per row) and a "Load older entries" button for the cursor pages.
 *
 * Feed it with `useAuditLog(adapter, { timeZone, locale, pageSize })`. The adapter is small, plain and cursor based:
 * - `fetch({ q, filters, exclude, from?, to?, cursor, limit })` returns `{ rows, facets?, next }`. `filters` and
 *   `exclude` hold actor ids, action keys and entity types; `from`/`to` are the chosen time range's first and last
 *   day ("YYYY-MM-DD", inclusive, in the log's zone); `cursor` is null for the newest page, else the last `next`.
 *   A row is `{ id, at (ISO instant), actor { id, label }, action, entity { type, id, label }, details? }`; `details`
 *   is a sentence or field -> value pairs. `facets` per field is `[{ value, label?, count }]`: the filter options
 *   with counts within the other filters.
 * - `actionLabel` and `entityTypeLabel`: a function or a map from the app's i18n; an unknown key shows as itself.
 * - `itemHref(entityType, entityId)`: the item's link, or undefined for a plain label (deleted, not viewable).
 *
 * Options of `useAuditLog` add the `outcome` and `address` columns (fields of an entry), an Item ID filter, the app's own
 * `extraFilters` and `classifyError`; with the `exportable` prop a button downloads the shown rows as CSV, and with
 * `clickToFilter` a click on the actor or the item filters to it. When the read is refused (`log.blocked`) the `blocked`
 * slot ({ kind: "forbidden" | "step-up", retry }) replaces the table; its default is a short message and "Try again".
 * Times show with `Intl.DateTimeFormat` in the given zone inside `<time datetime>`. Filters: actor, action, item type
 * (facets with counts, each click cycles off, is, is not) and the time range (relative presets or From/To).
 * Texts (auditLabel, auditTime, auditActor, auditAction, auditEntity, auditEntityType, auditDetails, auditNoDetails,
 * auditEmpty, auditLoadMore, auditLoadingMore, auditShown, auditEnd) come from `uiShellConfigKey`.
 */
const props = defineProps<{
  log: AuditLog;
  /** The log's name for assistive tech; default the `auditLabel` text. */
  label?: string;
  /** Show an "Export CSV" button that downloads the shown rows. */
  exportable?: boolean;
  /** Make the actor and the item in a row buttons that filter the log to them. */
  clickToFilter?: boolean;
}>();

const text = useShellText();
const list = computed(() => props.log.list);
const name = computed(() => props.label ?? text.auditLabel);
const rows = computed(() => list.value.rows.value.length);
const showMore = computed(() => list.value.status.value === "ready");

function detailPairs(entry: AuditEntry): [string, string][] {
  const details = entry.details;
  if (details === undefined || typeof details === "string") return [];
  return Object.entries(details).map(([key, value]) => [key, value === null ? "" : String(value)]);
}

function download(): void {
  const url = URL.createObjectURL(new Blob([props.log.csv()], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "activity-log.csv";
  link.click();
  URL.revokeObjectURL(url);
}

const columnKey = (column: ListColumn<AuditEntry>): string => column.key;
// "Load more" goes away after the last page, a filter button with its row.
const box = useTemplateRef<HTMLElement>("box");
useFocusWhenRemoved(() => [props.log.hasMore.value, rows.value, props.log.blocked.value], () => box.value);
</script>

<template>
  <section ref="box" class="ui-audit" :aria-label="name">
    <div v-if="log.blocked.value !== undefined" class="ui-audit__blocked" role="alert">
      <slot name="blocked" :kind="log.blocked.value" :retry="log.reload">
        <p>{{ log.blocked.value === "forbidden" ? text.auditForbidden : text.auditStepUp }}</p>
        <button type="button" class="ui-list__btn" @click="log.reload()">{{ text.auditRetry }}</button>
      </slot>
    </div>
    <template v-else>
    <UiListToolbar :list="list" :share="false" />
    <button v-if="exportable" type="button" class="ui-list__btn ui-audit__export" @click="download">{{ text.auditExport }}</button>
    <UiListView :list="list" :label="name">
      <template #cell="{ row, column }">
        <time v-if="columnKey(column) === 'at'" :datetime="row.at">{{ log.formatTime(row.at) }}</time>
        <template v-else-if="columnKey(column) === 'actor'">
          <button v-if="clickToFilter" type="button" class="ui-audit__filter" @click="log.filterBy('actor', row.actor.id)">{{ row.actor.label }}</button>
          <template v-else>{{ row.actor.label }}</template>
        </template>
        <template v-else-if="columnKey(column) === 'outcome'">{{ row.outcome }}</template>
        <template v-else-if="columnKey(column) === 'address'">{{ row.address }}</template>
        <template v-else-if="columnKey(column) === 'action'">{{ log.actionLabel(row.action) }}</template>
        <template v-else>
          <button v-if="clickToFilter" type="button" class="ui-audit__filter ui-audit__type" @click="log.filterBy('entityType', row.entity.type)">{{ log.entityTypeLabel(row.entity.type) }}</button>
          <span v-else class="ui-audit__type">{{ log.entityTypeLabel(row.entity.type) }}</span>
          <a v-if="log.href(row) !== undefined" class="ui-audit__link" :href="log.href(row)">{{ row.entity.label }}</a>
          <span v-else class="ui-audit__plain">{{ row.entity.label }}</span>
        </template>
      </template>
      <template #empty>
        <p>{{ text.auditEmpty }}</p>
      </template>
      <template #expand="{ row }">
        <div class="ui-audit__details" role="group" :aria-label="text.auditDetails">
          <p v-if="typeof row.details === 'string'">{{ row.details }}</p>
          <dl v-else-if="detailPairs(row).length > 0">
            <template v-for="[key, value] in detailPairs(row)" :key="key">
              <dt>{{ key }}</dt>
              <dd>{{ value }}</dd>
            </template>
          </dl>
          <p v-else>{{ text.auditNoDetails }}</p>
        </div>
      </template>
    </UiListView>
    <div v-if="showMore" class="ui-audit__more">
      <p class="ui-audit__count" role="status">{{ fmt(log.hasMore.value ? text.auditShown : text.auditEnd, { n: rows }) }}</p>
      <button
        v-if="log.hasMore.value"
        type="button"
        class="ui-list__btn ui-audit__loadmore"
        :aria-busy="log.loadingMore.value || log.reloading.value ? 'true' : undefined"
        :aria-disabled="log.reloading.value ? 'true' : undefined"
        v-bind="held(log.loadingMore.value)"
        @click="log.loadMore()"
      >
        {{ log.loadingMore.value ? text.auditLoadingMore : text.auditLoadMore }}
      </button>
    </div>
    </template>
  </section>
</template>
