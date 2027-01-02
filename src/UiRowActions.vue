<script setup lang="ts">
import { held } from "./shell/keepFocus";
import "./lists/lists.css";
import "./shell/shell.css";
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";

import { useUiIcons } from "./icons";
import { useListText } from "./lists/listText";

/**
 * One action on a list row. `tooltip` is the hover text, and the accessible name only if it contains the label
 * (WCAG 2.5.3). With `href` the action is a link that opens in a new tab when its address is on another origin (`run` is then optional). `icon` is a meaning (`"edit"`) or an SVG path
 * (24x24 viewBox) shown before the label.
 */
export interface RowActionItem {
  key: string;
  label: string;
  tooltip?: string;
  icon?: string;
  run?: () => void;
  href?: string;
  disabled?: boolean;
  /** Shown in the danger colour; in the menu it comes last, after a separator. */
  destructive?: boolean;
}

/**
 * Row actions: a "⋮" menu on narrow screens (or with `menu`), inline buttons on wider ones. A `destructive` action is
 * in the danger colour and, in the menu, last after a separator; its `run` is where the page asks for confirmation.
 */
const props = defineProps<{ actions: readonly RowActionItem[]; menuLabel?: string; busy?: boolean; menu?: boolean }>();
const text = useListText();
const resolve = useUiIcons();
const safe = computed(() => props.actions.filter((action) => action.destructive !== true));
const risky = computed(() => props.actions.filter((action) => action.destructive === true));
const narrow = ref(false);
const details = useTemplateRef<HTMLDetailsElement>("details");
let query: MediaQueryList | undefined;
function sync(): void {
  narrow.value = query?.matches === true;
}
onMounted(() => {
  if (typeof matchMedia === "undefined") return;
  query = matchMedia("(max-width: 600px)");
  sync();
  query.addEventListener("change", sync);
});
onBeforeUnmount(() => query?.removeEventListener("change", sync));

/** An address on another origin opens in a new tab; an in-app one stays in this tab. */
function newTab(href: string): boolean {
  try {
    return new URL(href, window.location.href).origin !== window.location.origin;
  } catch {
    return false;
  }
}
function name(action: RowActionItem): string {
  const tooltip = action.tooltip;
  return tooltip !== undefined && tooltip.toLowerCase().includes(action.label.toLowerCase()) ? tooltip : action.label;
}
function off(action: RowActionItem): boolean {
  return action.disabled === true || props.busy === true;
}
function close(): void {
  if (details.value !== null) details.value.open = false;
}
function pick(action: RowActionItem): void {
  // The pressed item is hidden with the menu: its button takes the focus, before `run` may open a dialog.
  const summary = details.value?.contains(document.activeElement) === true ? details.value.querySelector("summary") : null;
  close();
  summary?.focus();
  action.run?.();
}
function escape(event: KeyboardEvent): void {
  if (details.value?.open !== true) return;
  // Handled here: a list around the menu (UiListView) then leaves its selection alone (Escape in layers).
  event.preventDefault();
  const summary = details.value.querySelector("summary");
  close();
  summary?.focus();
}
</script>

<template>
  <details v-if="menu === true || narrow" ref="details" class="ui-list__pop ui-rowactions" @keydown.esc="escape">
    <summary class="ui-list__btn" :aria-label="menuLabel ?? text.moreActions" :title="menuLabel ?? text.moreActions">⋮</summary>
    <div>
      <template v-for="action in [...safe, ...risky]" :key="action.key">
        <hr v-if="action === risky[0] && safe.length > 0" class="ui-rowactions__sep" />
        <a
          v-if="action.href !== undefined && !off(action)"
          class="ui-list__btn"
          :class="{ 'ui-list__btn--danger': action.destructive }"
          :href="action.href"
          :target="newTab(action.href) ? '_blank' : undefined"
          :rel="newTab(action.href) ? 'noopener noreferrer' : undefined"
          :aria-label="name(action) === action.label ? undefined : name(action)"
          :title="action.tooltip"
          @click="close"
        >
          {{ action.label }}<span v-if="newTab(action.href)" class="ui-sr"> {{ text.opensInNewTab }}</span>
        </a>
        <button
          v-else
          type="button"
          class="ui-list__btn"
          :class="{ 'ui-list__btn--danger': action.destructive }"
          v-bind="held(off(action))"
          :aria-label="name(action) === action.label ? undefined : name(action)"
          :title="action.tooltip"
          @click="pick(action)"
        >
          {{ action.label }}
        </button>
      </template>
    </div>
  </details>
  <span v-else class="ui-rowactions">
    <template v-for="action in actions" :key="action.key">
      <a
        v-if="action.href !== undefined && !off(action)"
        class="ui-list__btn"
        :class="{ 'ui-list__btn--danger': action.destructive }"
        :href="action.href"
        :target="newTab(action.href) ? '_blank' : undefined"
        :rel="newTab(action.href) ? 'noopener noreferrer' : undefined"
        :aria-label="name(action)"
        :title="action.tooltip ?? action.label"
      >
        <svg v-if="action.icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path :d="resolve(action.icon)" fill="currentColor" /></svg>
        {{ action.label }}<span v-if="newTab(action.href)" class="ui-sr"> {{ text.opensInNewTab }}</span>
      </a>
      <button
        v-else
        type="button"
        class="ui-list__btn"
        :class="{ 'ui-list__btn--danger': action.destructive }"
        v-bind="held(off(action))"
        :aria-label="name(action)"
        :title="action.tooltip ?? action.label"
        @click="pick(action)"
      >
        <svg v-if="action.icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path :d="resolve(action.icon)" fill="currentColor" /></svg>
        {{ action.label }}
      </button>
    </template>
  </span>
</template>
