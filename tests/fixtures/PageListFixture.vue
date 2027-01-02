<script setup lang="ts">
import { computed, ref } from "vue";

import { defineList, UiPageList, useList } from "../../src";

interface Report {
  id: string;
  name: string;
}

/** A `UiPageList` over `useList`, with the source in the test's hands; `slots` names the parts it replaces. */
const props = defineProps<{ rows?: Report[]; loading?: boolean; error?: unknown; refreshes?: (() => unknown) | undefined; slots?: string[]; bare?: boolean; compact?: boolean; searchSubmit?: boolean; action?: { label: string }; emptyText?: string }>();
defineEmits<{ open: [row: Report]; retry: []; add: [] }>();

const rows = computed(() => props.rows ?? []);
const list = useList(
  defineList<Report>({ id: "reports", columns: [{ key: "name", label: "Name", pinned: true }], rowId: (row) => row.id, pageSize: 2, rowActions: [{ key: "open", label: "Open", run: () => undefined }] }),
  { rows, total: computed(() => rows.value.length), loading: computed(() => props.loading === true), error: computed(() => props.error ?? null) },
  props.refreshes === undefined ? {} : { refresh: props.refreshes },
);
const opened = ref("");
const has = (name: string): boolean => props.slots?.includes(name) === true;
defineExpose({ list });
</script>

<template>
  <UiPageList title="Reports" :list="list" :action="action" add-label="New report" :empty-text="emptyText" :no-toolbar="bare" :no-paging="bare" :compact="compact" :search-submit="searchSubmit" @row-click="opened = $event.name; $emit('open', $event)" @retry="$emit('retry')" @add="$emit('add')">
    <template v-if="has('toolbar')" #toolbar="{ list: own }"><p class="my-toolbar">{{ own?.definition.id }}</p></template>
    <template v-if="has('default')" #default="{ list: own }"><p class="my-rows">{{ own?.rows.value.length }} rows</p></template>
    <template v-if="has('paging')" #paging><p class="my-paging">Paging</p></template>
    <template v-if="has('refresh')" #refresh><button type="button" class="my-refresh">Reload</button></template>
    <template v-if="has('header')" #header><h2 class="my-header">Own header</h2></template>
    <template v-if="has('cell')" #cell="{ row }"><span class="my-cell">{{ row.name.toUpperCase() }}</span></template>
    <template v-if="has('cell-name')" #cell-name="{ row }"><span class="my-col-cell">[{{ row.name }}]</span></template>
    <template v-if="has('row')" #row="{ row }"><span class="my-row">{{ row.name }}</span></template>
    <template v-if="has('row-actions')" #row-actions="{ row }"><button type="button" class="my-action">Archive {{ row.name }}</button></template>
    <template v-if="has('actions')" #actions><button type="button" class="my-page-action">Export</button></template>
    <template v-if="has('empty')" #empty><p class="my-empty">No reports yet</p></template>
    <template v-if="has('no-results')" #no-results><p class="my-none">Nothing matches</p></template>
    <template v-if="has('error')" #error><p class="my-error">Reports are away</p></template>
    <template v-if="has('loading')" #loading><p class="my-loading">Fetching</p></template>
  </UiPageList>
  <p data-testid="opened">{{ opened }}</p>
</template>
