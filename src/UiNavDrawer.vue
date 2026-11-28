<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from "vue";

import "./nav/nav.css";
import { useNarrow } from "./shell/useNarrow";

/**
 * Holds the menu: always visible on a wide screen, an off-canvas panel on a phone (under 768 px) that `v-model` opens.
 * While open on a phone: Esc and a tap on the scrim close it, focus moves in and returns to the control that opened
 * it, and the rest of the page is `inert` (every sibling of the drawer and of its ancestors), so Tab stays in the menu.
 * `closeLabel` names the scrim button. Put `UiNav` in the default slot.
 */
defineProps<{ closeLabel: string }>();
const open = defineModel<boolean>({ default: false });
const root = ref<HTMLElement | null>(null);
const panel = ref<HTMLElement | null>(null);
const narrow = useNarrow(768);
let opener: HTMLElement | null = null;
/** The elements this drawer made inert, given back on close; one already inert is left alone. */
let madeInert: Element[] = [];

function onKey(event: KeyboardEvent): void {
  if (event.key === "Escape" && open.value) {
    event.stopPropagation();
    open.value = false;
  }
}

function lockOutside(): void {
  let node = root.value;
  while (node?.parentElement && node !== document.body) {
    for (const sibling of node.parentElement.children) {
      if (sibling !== node && !sibling.hasAttribute("inert")) {
        sibling.setAttribute("inert", "");
        madeInert.push(sibling);
      }
    }
    node = node.parentElement;
  }
}
function unlockOutside(): void {
  for (const element of madeInert) element.removeAttribute("inert");
  madeInert = [];
}

watch(open, async (value) => {
  if (value) {
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    await nextTick();
    panel.value?.querySelector<HTMLElement>("a, button")?.focus();
  } else {
    unlockOutside(); // the opener is outside: it must be focusable again first
    opener?.focus();
    opener = null;
  }
});
// Inert outside only while the drawer is a modal panel (open on a phone); on a wide screen the page stays usable.
watch(
  () => open.value && narrow.value,
  (modal) => {
    unlockOutside();
    if (modal) lockOutside();
  },
  { flush: "post" },
);
onBeforeUnmount(() => {
  unlockOutside();
  opener = null;
});
</script>

<template>
  <div ref="root" class="ui-nav-drawer" :class="{ 'ui-nav-drawer--open': open }" @keydown="onKey">
    <button v-if="open" type="button" class="ui-nav-drawer__scrim" :aria-label="closeLabel" tabindex="-1" @click="open = false" />
    <div ref="panel" class="ui-nav-drawer__panel"><slot /></div>
  </div>
</template>
