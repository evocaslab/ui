<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";

import "./shell/shell.css";
import { fmt } from "./lists/listText";
import { pageCount } from "./lists/paging";
import { useFocusAfterBusy, useFocusAfterChange } from "./shell/keepFocus";
import { useShellText } from "./shell/shellText";

/**
 * The row count and the pages under a list: previous / next buttons around numbered pages (the first, the last and a
 * window around the current one; 3 numbers on a phone, `visible` otherwise) and a rows-per-page select when `total`
 * exceeds the smallest size. `v-model:page` counts from 1; `v-model:size` is one of `sizes`. The `size` slot (scope
 * `{ size, sizes, disabled, update }`) replaces the select, for an app's own control. Changing the size is the page's cue
 * to go back to page 1 (it watches `size`). Targets are at least 44 px. Numbered pages need `total`, `sizes`,
 * `v-model:page` and `v-model:size`. The keyboard focus stays in the pager: Next on the way to the last page (Previous to
 * the first) hands it to the current page's number, and a pager that is `disabled` while the rows load gives it back.
 *
 * `mode="more"` is for an API that pages by cursor and has no page numbers or total: the count of rows on screen
 * (`shown`, a polite live region) and, while `hasMore`, a "Load more" button that emits `loadMore`. Set `loading` while
 * the next rows are on the way: the button keeps focus, says it is loading and ignores presses. When the last rows
 * arrive and the focused button goes away, focus moves to the count. The page keeps the cursor and the rows.
 */
// A union, so numbered pages require their four values and "more" does not. Both arms declare the same names with the
// same types: Vue merges a union into one runtime declaration, where a name that any arm marks optional is optional.
const props = withDefaults(
  defineProps<
    {
      disabled?: boolean;
      visible?: number;
      shown?: number;
      hasMore?: boolean;
      loading?: boolean;
    } & (
      | { mode?: "pages"; total: number; sizes: readonly number[]; page: number; size: number }
      | { mode: "more"; total?: number; sizes?: readonly number[]; page?: number; size?: number }
    )
  >(),
  { total: 0, sizes: () => [], visible: 7, mode: "pages", shown: 0 },
);
const page = defineModel<number>("page", { default: 1 });
const size = defineModel<number>("size", { default: 10 });
const emit = defineEmits<{ loadMore: [] }>();
const text = useShellText();
const count = ref<HTMLElement>();
const button = ref<HTMLButtonElement>();
function loadMore(): void {
  if (props.loading !== true) emit("loadMore");
}
// Runs before the DOM update, while the button that is about to go can still hold focus.
watch(
  () => props.hasMore,
  async (more) => {
    if (more === true || button.value === undefined || document.activeElement !== button.value) return;
    await nextTick();
    count.value?.focus();
  },
);
const nav = ref<HTMLElement>();
const currentPage = (): HTMLElement | null | undefined => nav.value?.querySelector<HTMLElement>("[aria-current=page]");
useFocusAfterChange(
  () => page.value,
  () => nav.value,
  currentPage,
);
useFocusAfterBusy(
  () => nav.value,
  () => props.disabled === true,
  currentPage,
);
const pages = computed(() => pageCount(props.total, size.value));
const showSize = computed(() => props.total > Math.min(...props.sizes));
const phone = ref(false);
let query: MediaQueryList | undefined;
const sync = (): void => {
  phone.value = query?.matches === true;
};
onMounted(() => {
  if (typeof matchMedia === "undefined") return;
  query = matchMedia("(max-width: 600px)");
  sync();
  query.addEventListener("change", sync);
});
onBeforeUnmount(() => query?.removeEventListener("change", sync));
/** Page numbers to show; `null` is a gap. */
const numbers = computed<(number | null)[]>(() => {
  const slots = phone.value ? 3 : props.visible;
  const last = pages.value;
  if (last <= slots) return Array.from({ length: last }, (_, i) => i + 1);
  if (slots < 5) {
    const start = Math.min(Math.max(1, page.value - Math.floor(slots / 2)), last - slots + 1);
    return Array.from({ length: slots }, (_, i) => start + i);
  }
  const inner = slots - 2;
  let start = Math.max(2, page.value - Math.floor((inner - 1) / 2));
  start = Math.min(start, last - inner);
  const mid = Array.from({ length: inner }, (_, i) => start + i);
  const out: (number | null)[] = [1, ...mid, last];
  if (start > 2) out[1] = null;
  if (start + inner - 1 < last - 1) out[out.length - 2] = null;
  return out;
});
function update(value: number): void {
  if (Number.isFinite(value)) size.value = value;
}
function onSize(event: Event): void {
  update(Number((event.target as HTMLSelectElement).value));
}
</script>

<template>
  <div v-if="mode === 'more'" class="ui-pager">
    <span ref="count" class="ui-pager__rows" tabindex="-1" aria-live="polite">{{ fmt(shown === 1 ? text.pagerShownOne : text.pagerShown, { n: shown }) }}</span>
    <button v-if="hasMore" ref="button" type="button" class="ui-pager__more" data-load-more :disabled="disabled === true" :aria-disabled="loading === true ? 'true' : undefined" @click="loadMore">
      {{ loading === true ? text.busy : text.pagerLoadMore }}
    </button>
  </div>
  <div v-else class="ui-pager">
    <span class="ui-pager__rows">{{ fmt(total === 1 ? text.pagerRowsOne : text.pagerRows, { n: total }) }}</span>
    <nav v-if="pages > 1" ref="nav" class="ui-pager__nav" :aria-label="text.pagerNav">
      <button type="button" class="ui-pager__btn" :disabled="disabled === true || page <= 1" :aria-label="text.pagerPrev" @click="page -= 1">‹</button>
      <span class="ui-pager__pages">
        <template v-for="(n, i) in numbers" :key="n ?? `gap${i}`">
          <span v-if="n === null" class="ui-pager__gap" aria-hidden="true">…</span>
          <button v-else type="button" class="ui-pager__num" :disabled="disabled === true" :aria-current="n === page ? 'page' : undefined" :aria-label="fmt(text.pagerPageN, { n })" @click="page = n">{{ n }}</button>
        </template>
      </span>
      <button type="button" class="ui-pager__btn" :disabled="disabled === true || page >= pages" :aria-label="text.pagerNext" @click="page += 1">›</button>
      <span class="ui-pager__page ui-stat__sr" aria-live="polite">{{ fmt(text.pagerPage, { page, pages }) }}</span>
    </nav>
    <slot v-if="showSize" name="size" :size="size" :sizes="sizes" :disabled="disabled === true" :update="update">
      <label class="ui-pager__size">
        <span>{{ text.pagerPerPage }}</span>
        <select :value="size" :disabled="disabled === true" @change="onSize">
          <option v-for="s in sizes" :key="s" :value="s">{{ s }}</option>
        </select>
      </label>
    </slot>
  </div>
</template>
