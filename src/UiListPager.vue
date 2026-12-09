<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";

import "./shell/shell.css";
import { fmt } from "./lists/listText";
import { pageCount } from "./lists/paging";
import { useShellText } from "./shell/shellText";

/**
 * The row count and the pages under a list: previous / next buttons around numbered pages (the first, the last and a
 * window around the current one; 3 numbers on a phone, `visible` otherwise) and a rows-per-page select when `total`
 * exceeds the smallest size. `v-model:page` counts from 1; `v-model:size` is one of `sizes`. The `size` slot (scope
 * `{ size, sizes, disabled, update }`) replaces the select, for an app's own control. Changing the size is the page's cue
 * to go back to page 1 (it watches `size`). Targets are at least 44 px.
 */
const props = withDefaults(defineProps<{ total: number; sizes: readonly number[]; disabled?: boolean; visible?: number }>(), { visible: 7 });
const page = defineModel<number>("page", { required: true });
const size = defineModel<number>("size", { required: true });
const text = useShellText();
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
  <div class="ui-pager">
    <span class="ui-pager__rows">{{ fmt(total === 1 ? text.pagerRowsOne : text.pagerRows, { n: total }) }}</span>
    <nav v-if="pages > 1" class="ui-pager__nav" :aria-label="text.pagerNav">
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
