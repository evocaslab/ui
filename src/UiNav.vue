<script setup lang="ts">
import { computed, reactive, ref } from "vue";

import "./nav/nav.css";
import UiCollapsible from "./UiCollapsible.vue";
import { activeNavGroupId, activeNavId, visibleNav } from "./nav/navDefinition";
import type { NavGroup, NavItem } from "./nav/navDefinition";

/**
 * The menu of an app, from a definition. `url` is the current route (`route.fullPath`): an entry is current for its
 * whole subtree and with any query string (`/lists` is current on `/lists?status=x` and `/lists/42/edit`), or where its
 * `activeFor` patterns say; the most specific entry wins and carries `aria-current="page"`. Entries the `can`
 * callback refuses are hidden. Groups are collapsible (the one holding the current entry opens; with `persistKey`
 * each is remembered); `collapsed` is the icon rail: labels stay for assistive tech and as the tooltip.
 * Router-agnostic: a plain link emits `navigate` for a normal click; the `link` slot swaps in the router's own link.
 * Up/Down/Home/End move between entries. Slots: `icon` (scoped `item`), `link` (scoped `item`, `current`, `href`).
 */
const props = withDefaults(
  defineProps<{
    groups: readonly NavGroup[];
    url: string;
    label: string;
    can?: (permission: string) => boolean;
    collapsed?: boolean;
    persistKey?: string | undefined;
  }>(),
  { can: () => true, collapsed: false, persistKey: undefined },
);
const emit = defineEmits<{ navigate: [item: NavItem] }>();

const shown = computed(() => visibleNav(props.groups, props.can));
const current = computed(() => activeNavId(shown.value, props.url));
const currentGroup = computed(() => activeNavGroupId(shown.value, props.url));
const flat = computed(() => props.collapsed || shown.value.length === 1);
const opened = reactive<Record<string, boolean>>({});
const root = ref<HTMLElement | null>(null);

function onClick(event: MouseEvent, item: NavItem): void {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  emit("navigate", item);
}

function onKey(event: KeyboardEvent): void {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) || root.value === null) return;
  const links = [...root.value.querySelectorAll<HTMLElement>(".ui-nav__link")];
  const index = links.findIndex((link) => link === document.activeElement);
  if (index === -1) return;
  const step = event.key === "ArrowDown" ? index + 1 : index - 1;
  const target = event.key === "Home" ? 0 : event.key === "End" ? links.length - 1 : step;
  links[Math.max(0, Math.min(links.length - 1, target))]?.focus();
  event.preventDefault();
}
</script>

<template>
  <nav ref="root" class="ui-nav" :class="{ 'ui-nav--collapsed': collapsed }" :aria-label="label" @keydown="onKey">
    <section v-for="group in shown" :key="group.id" class="ui-nav__group" :aria-label="flat ? group.label : undefined">
      <component
        :is="flat ? 'div' : UiCollapsible"
        v-bind="flat ? {} : { modelValue: opened[group.id] ?? true, reveal: currentGroup === group.id, persistKey: persistKey === undefined ? undefined : `${persistKey}.${group.id}`, headingLevel: 2 }"
        @update:model-value="(value: boolean) => (opened[group.id] = value)"
      >
        <template v-if="!flat" #title>{{ group.label }}</template>
        <ul class="ui-nav__list">
          <li v-for="item in group.items" :key="item.id">
            <slot name="link" :item="item" :current="current === item.id" :href="item.to">
              <a
                class="ui-nav__link"
                :href="item.to"
                :title="collapsed ? item.label : undefined"
                :aria-current="current === item.id ? 'page' : undefined"
                @click="onClick($event, item)"
              >
                <slot name="icon" :item="item" />
                <span class="ui-nav__label">{{ item.label }}</span>
                <span v-if="item.badge !== undefined" class="ui-nav__badge">
                  <span aria-hidden="true">{{ item.badge }}</span>
                  <span class="ui-nav__sr">{{ item.badgeLabel ?? item.badge }}</span>
                </span>
              </a>
            </slot>
          </li>
        </ul>
      </component>
    </section>
  </nav>
</template>
