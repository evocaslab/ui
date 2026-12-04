<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from "vue";

import "./nav/nav.css";
import UiCollapsible from "./UiCollapsible.vue";
import { fmt } from "./lists/listText";
import { uiPlural } from "./locale/plural";
import { activeNavGroupId, activeNavId, activeNavParentId, badgeKindOf, capBadge, rollUpBadges, visibleNav } from "./nav/navDefinition";
import type { BadgeKind, NavChild, NavGroup, NavItem, RolledBadge } from "./nav/navDefinition";
import { useShellText } from "./shell/shellText";

/**
 * The menu of an app, from a definition. `url` is the current route (`route.fullPath`): an entry is current for its
 * whole subtree and with any query string (`/lists` is current on `/lists?status=x` and `/lists/42/edit`), or where its
 * `activeFor` patterns say; the most specific entry wins and carries `aria-current="page"`. Entries the `can`
 * callback refuses are hidden (a refused child adds nothing to a count). Groups are collapsible (the one holding the
 * current entry opens; with `persistKey` each is remembered); `collapsed` is the icon rail: labels stay for assistive
 * tech and as the tooltip. An item may have one level of `items` (children): the link keeps navigating and a button
 * beside it opens the children (disclosure links, not an ARIA menu); the parent of the current child opens.
 * Counts roll up: a closed group, a parent with closed children and every group in the rail show the sum of the
 * counts inside (capped `99+`, a dot when only dots are inside); the full number is in the accessible name, there is
 * no live region; `rollUp: false` on an entry opts it out. Router-agnostic: a plain link emits `navigate` for a
 * normal click; the `link` slot swaps in the router's own link. Up/Down/Home/End move between the visible links.
 * Slots: `icon` (scoped `item`, also for children), `group-icon` (scoped `group`), `link` (scoped `item`, `current`, `href`).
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

const text = useShellText();
const uid = useId();
const shown = computed(() => visibleNav(props.groups, props.can));
const current = computed(() => activeNavId(shown.value, props.url));
const currentGroup = computed(() => activeNavGroupId(shown.value, props.url));
const flat = computed(() => props.collapsed || shown.value.length === 1);
const opened = reactive<Record<string, boolean>>({});
const openItems = reactive<Record<string, boolean>>({});
const root = ref<HTMLElement | null>(null);
const groupIds = computed(() => new Set(shown.value.map((group) => group.id)));

watch(
  () => activeNavParentId(shown.value, props.url),
  (id) => {
    if (id !== undefined) openItems[id] = true;
  },
  { immediate: true },
);

// A single group has no header, so it is never closed; in the rail `rollUpBadges` closes everything itself.
const rolled = computed(() =>
  rollUpBadges(shown.value, (id) => (groupIds.value.has(id) ? flat.value || (opened[id] ?? true) : openItems[id] === true), props.collapsed),
);

interface Mark {
  kind: BadgeKind;
  text: string;
  /** What assistive tech hears; the visible mark is `aria-hidden`. */
  name: string;
}

function language(): string {
  return typeof document === "undefined" ? "en" : document.documentElement.lang || "en";
}
function rolledMark(badge: RolledBadge): Mark {
  if (badge.kind === "dot") return { kind: "dot", text: "", name: text.navRolledDot };
  const forms = text.navRolledUp.split("|").map((form) => form.trim());
  return { kind: "count", text: capBadge(badge.count), name: fmt(uiPlural(badge.count, forms, language()), { n: badge.count }) };
}
function ownMark(entry: NavChild): Mark | undefined {
  if (entry.badge === undefined) return undefined;
  const kind = badgeKindOf(entry);
  return { kind, text: kind === "dot" ? "" : String(entry.badge), name: entry.badgeLabel ?? String(entry.badge) };
}
function itemMark(entry: NavChild): Mark | undefined {
  const badge = rolled.value.items[entry.id];
  return badge === undefined ? ownMark(entry) : rolledMark(badge);
}
function groupMark(group: NavGroup): Mark | undefined {
  const badge = rolled.value.groups[group.id];
  return badge === undefined ? undefined : rolledMark(badge);
}
function groupName(group: NavGroup): string {
  const mark = groupMark(group);
  return mark === undefined ? group.label : `${group.label}, ${mark.name}`;
}
const childrenId = (item: NavItem): string => `${uid}-${item.id}`;

function onClick(event: MouseEvent, item: NavChild): void {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  emit("navigate", item);
}

function onKey(event: KeyboardEvent): void {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) || root.value === null) return;
  const links = [...root.value.querySelectorAll<HTMLElement>(".ui-nav__link")].filter((link) => link.closest("[hidden]") === null);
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
    <section v-for="group in shown" :key="group.id" class="ui-nav__group" :aria-label="flat ? groupName(group) : undefined">
      <div v-if="collapsed && (group.icon !== undefined || groupMark(group) !== undefined)" class="ui-nav__group-mark" :title="group.label" aria-hidden="true">
        <slot name="group-icon" :group="group" />
        <span v-if="groupMark(group)" class="ui-nav__badge" :class="{ 'ui-nav__badge--dot': groupMark(group)?.kind === 'dot' }"><span aria-hidden="true">{{ groupMark(group)?.text }}</span></span>
      </div>
      <component
        :is="flat ? 'div' : UiCollapsible"
        v-bind="flat ? {} : { modelValue: opened[group.id] ?? true, reveal: currentGroup === group.id, persistKey: persistKey === undefined ? undefined : `${persistKey}.${group.id}`, headingLevel: 2 }"
        @update:model-value="(value: boolean) => (opened[group.id] = value)"
      >
        <template v-if="!flat" #title>
          <span class="ui-nav__group-title">
            <slot name="group-icon" :group="group" />
            <span class="ui-nav__label">{{ group.label }}</span>
            <template v-if="groupMark(group)">
              <span class="ui-nav__badge" :class="{ 'ui-nav__badge--dot': groupMark(group)?.kind === 'dot' }"><span aria-hidden="true">{{ groupMark(group)?.text }}</span></span>
              <span class="ui-nav__sr">, {{ groupMark(group)?.name }}</span>
            </template>
          </span>
        </template>
        <ul class="ui-nav__list">
          <li v-for="item in group.items" :key="item.id">
            <div class="ui-nav__row">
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
                  <template v-if="itemMark(item)">
                    <span class="ui-nav__badge" :class="{ 'ui-nav__badge--dot': itemMark(item)?.kind === 'dot' }">
                      <span aria-hidden="true">{{ itemMark(item)?.text }}</span>
                      <span class="ui-nav__sr">, {{ itemMark(item)?.name }}</span>
                    </span>
                  </template>
                </a>
              </slot>
              <button
                v-if="item.items && !collapsed"
                type="button"
                class="ui-nav__toggle"
                :aria-expanded="openItems[item.id] === true"
                :aria-controls="childrenId(item)"
                :aria-label="fmt(text.navToggle, { n: item.label })"
                @click="openItems[item.id] = openItems[item.id] !== true"
              >
                <span class="ui-nav__chevron" aria-hidden="true" />
              </button>
            </div>
            <ul v-if="item.items && !collapsed" :id="childrenId(item)" class="ui-nav__list ui-nav__list--children" :hidden="openItems[item.id] !== true">
              <li v-for="child in item.items" :key="child.id">
                <slot name="link" :item="child" :current="current === child.id" :href="child.to">
                  <a class="ui-nav__link" :href="child.to" :aria-current="current === child.id ? 'page' : undefined" @click="onClick($event, child)">
                    <slot name="icon" :item="child" />
                    <span class="ui-nav__label">{{ child.label }}</span>
                    <template v-if="ownMark(child)">
                      <span class="ui-nav__badge" :class="{ 'ui-nav__badge--dot': ownMark(child)?.kind === 'dot' }">
                        <span aria-hidden="true">{{ ownMark(child)?.text }}</span>
                        <span class="ui-nav__sr">, {{ ownMark(child)?.name }}</span>
                      </span>
                    </template>
                  </a>
                </slot>
              </li>
            </ul>
          </li>
        </ul>
      </component>
    </section>
  </nav>
</template>
