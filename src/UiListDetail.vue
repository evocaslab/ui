<script setup lang="ts">
import { useFocusWhenRemoved } from "./shell/keepFocus";
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";

import UiSplit from "./UiSplit.vue";

/**
 * List and detail that share one address per item: two panes side by side when both fit (`UiSplit`), two views when
 * they do not. The address says what is open (`itemId`) and the width says how; resizing never navigates. Opening from
 * the list emits `open` with `replace: false` when nothing is open and `replace: true` when switching items, so one
 * Back always returns to the list. Closing (button or Escape inside the detail pane) emits `close` with `back: true`
 * when the item was opened from the list in this visit, or `back: false` after a direct link. Focus moves to the
 * detail heading when an item opens and returns to the opener when it closes. The detail pane is a labelled region;
 * its slot receives `headingLevel` (`2` side by side, `1` alone) so the visible page keeps one `h1`.
 */
const props = withDefaults(
  defineProps<{
    /** Id of the open item from the address (for example `route.params.id`), or undefined/empty on the list. */
    itemId?: string | undefined;
    /** Minimum width of the list pane in CSS pixels. */
    mainMin?: number;
    /** Minimum width of the detail pane in CSS pixels. */
    sideMin?: number;
    /** Keeps the split share under `ui.split.<persistKey>.v1`. */
    persistKey?: string | undefined;
    /** Optional storage backend for the split share. */
    storage?: (Pick<Storage, "getItem" | "setItem"> & Partial<Pick<Storage, "removeItem">>) | undefined;
    /** Accessible name of the detail region landmark. */
    detailLabel?: string;
  }>(),
  {
    itemId: undefined,
    mainMin: 360,
    sideMin: 400,
    persistKey: undefined,
    storage: undefined,
    detailLabel: "Details",
  },
);

const emit = defineEmits<{
  /** The user opened an item from the list; `replace` is true when another item was already open. */
  open: [id: string, options: { replace: boolean }];
  /** The user closed the detail pane; `back` is true when it was opened from the list in this visit. */
  close: [options: { back: boolean }];
  /** The split mode changed (two panes vs one pane). */
  split: [split: boolean];
}>();

defineSlots<{
  list?: (scope: { split: boolean; itemId: string | undefined; open: (id: string, options?: { focus?: boolean }) => void; close: () => void }) => unknown;
  detail?: (scope: { split: boolean; itemId: string; headingLevel: 1 | 2; close: () => void }) => unknown;
  empty?: (scope: { split: boolean }) => unknown;
}>();

const currentId = computed(() => (props.itemId !== undefined && props.itemId !== "" ? props.itemId : undefined));
const hasOpen = computed(() => currentId.value !== undefined);
const show = computed<"main" | "side">(() => (hasOpen.value ? "side" : "main"));

const sideEl = useTemplateRef<HTMLElement>("sideEl");
const openedFromList = ref(false);
let opener: HTMLElement | null = null;
let moveFocus = false;

const detailHeadingLevel = (isSplit: boolean): 1 | 2 => (isSplit ? 2 : 1);

function focusDetailHeading(): void {
  const pane = sideEl.value;
  if (!pane) return;
  const target = pane.querySelector<HTMLElement>("h1, h2, h3, h4, [role='heading']") ?? pane;
  if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
  target.focus();
}

function restoreOpener(): void {
  if (opener !== null && opener.isConnected) {
    opener.focus();
  }
  opener = null;
}

function open(id: string, options?: { focus?: boolean }): void {
  const replace = hasOpen.value;
  moveFocus = options?.focus ?? true;
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (!replace) {
    openedFromList.value = true;
    opener = active;
  } else if (active !== null && sideEl.value?.contains(active) !== true) {
    opener = active;
  }
  emit("open", id, { replace });
  // The item is already open (the pane followed the list): its id will not change, so focus the heading now.
  if (id === currentId.value && moveFocus) {
    moveFocus = false;
    focusDetailHeading();
  }
}

function close(): void {
  if (!hasOpen.value) return;
  emit("close", { back: openedFromList.value });
}

function onSideKeydown(event: KeyboardEvent): void {
  if (event.key !== "Escape" || event.defaultPrevented || !hasOpen.value) return;
  const target = event.target instanceof Element ? event.target : null;
  if (target !== null && target.closest("dialog, [role='dialog'], input, textarea, select, [contenteditable='true']") !== null) return;
  event.preventDefault();
  close();
}

// A pane that was never opened from the list (a direct link) has no opener to return to once it closes.
useFocusWhenRemoved(currentId, () => sideEl.value);

watch(currentId, async (next, previous) => {
  if (next === undefined) {
    openedFromList.value = false;
    moveFocus = false;
    await nextTick();
    if (previous !== undefined) restoreOpener();
    return;
  }
  const shouldFocus = moveFocus;
  moveFocus = false;
  // `shouldFocus` is set only by `open()`, so a route change the user did not make never takes focus.
  if (previous !== next && shouldFocus) {
    await nextTick();
    focusDetailHeading();
  }
});

defineExpose({ open, close });
</script>

<template>
  <UiSplit :main-min="mainMin" :side-min="sideMin" :show="show" :persist-key="persistKey" :storage="storage" @split="emit('split', $event)">
    <template #main="{ split }">
      <slot name="list" :split="split" :item-id="currentId" :open="open" :close="close" />
    </template>
    <template #side="{ split }">
      <section ref="sideEl" class="ui-list-detail__side" :aria-label="detailLabel" @keydown="onSideKeydown">
        <slot v-if="currentId !== undefined" name="detail" :split="split" :item-id="currentId" :heading-level="detailHeadingLevel(split)" :close="close" />
        <slot v-else name="empty" :split="split" />
      </section>
    </template>
  </UiSplit>
</template>
