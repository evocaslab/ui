<script setup lang="ts">
import { UiListPaging, UiListToolbar, UiListView, type List } from "../../src";

/** One list part over a typed `useList` (through `h()` the generic parts get `unknown` rows and fail vue-tsc). */
defineProps<{
  list: List<{ id: string; name: string; when: string }>;
  part: "paging" | "toolbar" | "view";
  searchSubmit?: boolean;
  /** `column`: only `#cell-when`; `both`: `#cell` and `#cell-when`. */
  cells?: "column" | "both";
}>();
</script>

<template>
  <UiListPaging v-if="part === 'paging'" :list="list" />
  <UiListToolbar v-else-if="part === 'toolbar'" :list="list" :search-submit="searchSubmit" :search-delay="0" />
  <UiListView v-else :list="list" label="Rows">
    <template v-if="cells === 'both'" #cell="{ row, column }">
      <a v-if="column.key === 'name'" class="row-link" :href="`#${row.id}`">{{ row.name }}</a>
      <template v-else>{{ row.when }}</template>
    </template>
    <template v-if="cells === 'column'" #cell-when="{ row }"><time class="fmt-date">d:{{ row.when }}</time></template>
    <template v-else-if="cells === 'both'" #cell-when="{ row }"><span class="fmt-date">DATE:{{ row.when }}</span></template>
  </UiListView>
</template>
