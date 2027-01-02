<script setup lang="ts" generic="R">
import { held, useFocusWhenRemoved } from "./shell/keepFocus";
import "./lists/lists.css";
import { computed, useTemplateRef } from "vue";

import type { List } from "./lists/useList";
import { fmt, useListText } from "./lists/listText";
import { useShellText } from "./shell/shellText";
import UiListPager from "./UiListPager.vue";

/**
 * The paging under a list, bound to `useList`: numbered pages (`UiListPager` on `list.query.page`) or, when
 * `definition.loadMore` is set and the user picks it, a "Load more" button that grows the rows (`list.range` has
 * offset 0 and a limit of page × size; the page fetches that range). The rows-per-page choice comes from
 * `definition.pageSizes` and is remembered per list in `list.prefs.pageSize` (and written as `size=` in the URL with
 * `definition.urlPageSize`), as is the mode in `list.prefs.paging`.
 * A new size or mode goes back to page 1. The "rows shown" line is a polite live region, so a screen reader hears
 * the new count after "Load more".
 */
const props = defineProps<{ list: List<R>; disabled?: boolean }>();
const text = useListText();
const shell = useShellText();

const sizes = computed(() => props.list.definition.pageSizes ?? [props.list.pageSize.value]);
const cursor = computed(() => !props.list.hasTotal);
const more = computed(() => cursor.value || (props.list.definition.loadMore === true && props.list.prefs.paging === "more"));
const page = computed({
  get: () => props.list.query.page,
  set: (value: number) => {
    props.list.query.page = value;
  },
});
const size = computed({
  get: () => props.list.pageSize.value,
  set: (value: number) => {
    if (!sizes.value.includes(value)) return;
    props.list.prefs.pageSize = value;
    if (props.list.definition.urlPageSize === true) props.list.query.size = value;
  },
});
function onSize(event: Event): void {
  size.value = Number((event.target as HTMLSelectElement).value); // reason: the handler is bound to a <select>
}
// "Load more" goes away after the last row.
const box = useTemplateRef<HTMLElement>("box");
useFocusWhenRemoved(() => props.list.canLoadMore.value, () => box.value);
</script>

<template>
  <div ref="box" class="ui-paging" data-testid="list-paging">
    <div v-if="list.definition.loadMore === true && !cursor" class="ui-paging__mode" role="group" :aria-label="text.paging">
      <button type="button" class="ui-list__btn" :aria-pressed="!more" @click="list.prefs.paging = 'pages'">{{ text.pagingPages }}</button>
      <button type="button" class="ui-list__btn" :aria-pressed="more" @click="list.prefs.paging = 'more'">{{ text.loadMore }}</button>
    </div>
    <UiListPager v-if="!more" v-model:page="page" v-model:size="size" :total="list.total.value" :sizes="sizes" :disabled="disabled" />
    <div v-else class="ui-paging__more">
      <span class="ui-paging__shown" aria-live="polite">{{ cursor ? fmt(text.rowsShownNoTotal, { n: list.rows.value.length }) : fmt(text.rowsShown, { n: list.rows.value.length, total: list.total.value }) }}</span>
      <button v-if="list.canLoadMore.value" type="button" class="ui-list__btn" data-load-more v-bind="held(disabled === true)" @click="list.loadMore()">{{ text.loadMore }}</button>
      <label v-if="sizes.length > 1" class="ui-pager__size">
        <span>{{ shell.pagerPerPage }}</span>
        <select :value="size" :disabled="disabled === true" @change="onSize">
          <option v-for="s in sizes" :key="s" :value="s">{{ s }}</option>
        </select>
      </label>
    </div>
  </div>
</template>
