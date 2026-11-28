<script setup lang="ts">
import "./nav/tabbar.css";

/**
 * The bottom tab bar of a phone app: three to five destinations as links, the current one marked with
 * `aria-current="page"` (`active` is its id), and an optional raised centre action (`action`, a button between the
 * middle items, for "add to the current page") that has its own accessible name (`action.label`). Each target is at
 * least 44 px and the bar pads its bottom with `env(safe-area-inset-bottom)` so a home indicator never covers it.
 * Router-agnostic: a plain click emits `navigate` (use the `link` slot for the router's own link). Emits `action`
 * when the raised button is pressed. Put it in the `tabbar` slot of `UiAppShell`, which shows it only below its
 * `breakpoint`, or fix it to the bottom yourself. Slots: `icon` (scoped `item`), `action-icon`, `link` (scoped
 * `item`, `current`, `href`). Style with `--ui-tabbar-bg`, `--ui-tabbar-border`, `--ui-tabbar-action-bg` and
 * `--ui-tabbar-action-fg`.
 */
export interface TabBarItem {
  id: string;
  label: string;
  to: string;
  /** A count or short text; `badgeLabel` is what a screen reader hears instead. */
  badge?: number | string;
  badgeLabel?: string;
}
export interface TabBarAction {
  /** The accessible name of the raised button (translated by the app). */
  label: string;
  /** Show it after this many items (default: in the middle). */
  after?: number;
}

const props = withDefaults(
  defineProps<{
    items: readonly TabBarItem[];
    active?: string | undefined;
    label: string;
    action?: TabBarAction | undefined;
  }>(),
  { active: undefined, action: undefined },
);
const emit = defineEmits<{ navigate: [item: TabBarItem]; action: [] }>();
defineSlots<{
  icon?: (props: { item: TabBarItem }) => unknown;
  "action-icon"?: () => unknown;
  link?: (props: { item: TabBarItem; current: boolean; href: string }) => unknown;
}>();

function split(): number {
  return props.action?.after ?? Math.ceil(props.items.length / 2);
}
function onClick(event: MouseEvent, item: TabBarItem): void {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  emit("navigate", item);
}
</script>

<template>
  <nav class="ui-tabbar" :aria-label="label">
    <ul class="ui-tabbar__list">
      <template v-for="(item, index) in items" :key="item.id">
        <li v-if="action !== undefined && index === split()" class="ui-tabbar__action-cell">
          <button type="button" class="ui-tabbar__action" data-testid="tabbar-action" :aria-label="action.label" @click="emit('action')">
            <slot name="action-icon"><span aria-hidden="true">+</span></slot>
          </button>
        </li>
        <li class="ui-tabbar__cell">
          <slot name="link" :item="item" :current="active === item.id" :href="item.to">
            <a class="ui-tabbar__link" :href="item.to" :aria-current="active === item.id ? 'page' : undefined" @click="onClick($event, item)">
              <span class="ui-tabbar__icon"><slot name="icon" :item="item" /></span>
              <span class="ui-tabbar__label">{{ item.label }}</span>
              <span v-if="item.badge !== undefined" class="ui-tabbar__badge">
                <span aria-hidden="true">{{ item.badge }}</span>
                <span class="ui-tabbar__sr">{{ item.badgeLabel ?? item.badge }}</span>
              </span>
            </a>
          </slot>
        </li>
      </template>
      <li v-if="action !== undefined && split() >= items.length" class="ui-tabbar__action-cell">
        <button type="button" class="ui-tabbar__action" data-testid="tabbar-action" :aria-label="action.label" @click="emit('action')">
          <slot name="action-icon"><span aria-hidden="true">+</span></slot>
        </button>
      </li>
    </ul>
  </nav>
</template>
