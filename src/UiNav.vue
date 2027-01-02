<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, onUpdated, reactive, ref, useId, useSlots, useTemplateRef, watch } from "vue";

import "./nav/nav.css";
import "./tooltip.css";
import { useCutLabelTip } from "./nav/cutLabelTip";
import UiCollapsible from "./UiCollapsible.vue";
import UiNavIcon from "./nav/UiNavIcon.vue";
import { fmt } from "./lists/listText";
import { uiPlural } from "./locale/plural";
import { activeNavGroupId, activeNavId, activeNavParentId, badgeKindOf, capBadge, isIconPath, rollUpBadges, visibleNav } from "./nav/navDefinition";
import type { BadgeKind, NavChild, NavGroup, NavItem, RolledBadge } from "./nav/navDefinition";
import { useShellText } from "./shell/shellText";

/**
 * The menu of an app, from a definition. `url` is the current route (`route.fullPath`): an entry is current for its
 * whole subtree and with any query string (`/lists` is current on `/lists?status=x` and `/lists/42/edit`), or where its
 * `activeFor` patterns say; the most specific entry wins and carries `aria-current="page"`. Entries the `can`
 * callback refuses are hidden (a refused child adds nothing to a count). Groups are collapsible (the one holding the
 * current entry opens; with `persistKey` each is remembered); `initialOpen: "current"` starts with only that group open
 * (a remembered choice wins; a new current page opens its group and folds none; a group the user closed stays closed
 * until the current page leaves it and comes back). `collapsed` is the icon rail: labels stay for assistive
 * tech and as the tooltip. A long entry or group label wraps to two lines and then ends with "…"; a label that is cut
 * shows its full text in a tooltip on hover and focus (Escape closes it). An entry's `description` is its tooltip (in the rail "Label: description") and its accessible description. An item may have one level of `items` (children): the link keeps navigating and a button
 * beside it opens the children (disclosure links, not an ARIA menu); the parent of the current child opens.
 * Counts roll up: a closed group, a parent with closed children and every group in the rail show the sum of the
 * counts inside (capped `99+`, a dot when only dots are inside); the full number is in the accessible name, there is
 * no live region; `rollUp: false` on an entry opts it out. Router-agnostic: a plain link emits `navigate` for a
 * normal click; the `link` slot swaps in the router's own link. The menu is one Tab stop (the last focused entry, else the current one, else the first) with roving focus:
 * Up/Down/Home/End move between the visible links and group buttons, Right opens a closed group or entry (focus stays) or
 * moves into an open one, Left closes it or moves to the parent, and typing letters jumps to the next entry that starts with them.
 * Icons: an `icon` that is an SVG path (`@mdi/js`) is drawn here, in the menu and in the rail; a group's `color` tints
 * the icons of the group and its entries. In development an entry without one is warned about, unless a slot draws.
 * Slots, for an app that draws its own: `icon` (scoped `item`, also for children), `group-icon` (scoped `group`),
 * `link` (scoped `item`, `current`, `href`; it replaces the whole link, icon included).
 */
const props = withDefaults(
  defineProps<{
    groups: readonly NavGroup[];
    url: string;
    label: string;
    can?: (permission: string) => boolean;
    collapsed?: boolean;
    persistKey?: string | undefined;
    /** Which groups start open when nothing is remembered; read once, when a group first shows. */
    initialOpen?: "all" | "current";
  }>(),
  { can: () => true, collapsed: false, persistKey: undefined, initialOpen: "all" },
);
const emit = defineEmits<{ navigate: [item: NavItem] }>();
const slots = useSlots();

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
// Frozen at first sight: a group that stops being current must not fold by itself.
const starts: Record<string, boolean> = {};
const isOpen = (id: string): boolean => opened[id] ?? (starts[id] ??= props.initialOpen === "all" || currentGroup.value === id);

// The rail shows an entry by its icon alone, so a forgotten one must not wait for a user to find it.
if (import.meta.env.DEV) {
  watch(
    () => (slots["icon"] || slots["link"] ? "" : shown.value.flatMap((group) => group.items).filter((item) => !isIconPath(item.icon)).map((item) => item.id).join(", ")),
    (missing) => {
      if (missing !== "") console.warn(`[ui] menu entries without an icon: ${missing} (give each an SVG path, or fill the icon slot)`);
    },
    { immediate: true },
  );
}

watch(
  () => activeNavParentId(shown.value, props.url),
  (id) => {
    if (id !== undefined) openItems[id] = true;
  },
  { immediate: true },
);

// A single group has no header, so it is never closed; in the rail `rollUpBadges` closes everything itself.
const rolled = computed(() =>
  rollUpBadges(shown.value, (id) => (groupIds.value.has(id) ? flat.value || isOpen(id) : openItems[id] === true), props.collapsed),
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
const descId = (entry: NavChild): string => `${uid}-d-${entry.id}`;
/** The tooltip: the description (with the label in the rail, where it is the only text), else the label in the rail. */
function tip(entry: NavChild, withLabel: boolean): string | undefined {
  if (entry.description === undefined) return withLabel ? entry.label : undefined;
  return withLabel ? `${entry.label}: ${entry.description}` : entry.description;
}

function onClick(event: MouseEvent, item: NavChild): void {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  emit("navigate", item);
}

const ITEM = ".ui-nav__link, .ui-collapsible__trigger";
// The rail shows no labels, so nothing is cut there; its entries have their own `title`.
const tipBubble = useTemplateRef<HTMLElement>("tip");
const { text: tipText, show: showTip, leave: leaveTip } = useCutLabelTip(tipBubble, { rows: ITEM, label: ".ui-nav__label" }, () => !props.collapsed);
/** The arrow-key stops: links and group buttons on screen (a closed group or child list is `inert` or `hidden`). */
function items(): HTMLElement[] {
  if (root.value === null) return [];
  return [...root.value.querySelectorAll<HTMLElement>(ITEM)].filter((node) => node.closest("[hidden], [inert]") === null);
}
let lastStop: HTMLElement | null = null;
/** One Tab stop: the item last focused, else the current entry, else the first. Everything else is `tabindex="-1"`. */
function syncStops(): void {
  if (root.value === null) return;
  const list = items();
  const stop = list.find((node) => node === lastStop) ?? list.find((node) => node.getAttribute("aria-current") === "page") ?? list[0];
  for (const node of root.value.querySelectorAll<HTMLElement>(`${ITEM}, .ui-nav__toggle`)) node.tabIndex = node === stop ? 0 : -1;
}
function onFocusIn(event: FocusEvent): void {
  const target = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>(ITEM) : null;
  if (target === null) return;
  lastStop = target;
  syncStops();
}
onMounted(syncStops);
onUpdated(syncStops);
onBeforeUnmount(() => clearTimeout(typedTimer));

const rowToggle = (node: HTMLElement): HTMLElement | null => node.closest(".ui-nav__row")?.querySelector<HTMLElement>(".ui-nav__toggle") ?? null;
function labelOf(node: HTMLElement): string {
  return (node.querySelector(".ui-nav__label")?.textContent ?? node.textContent ?? "").trim().toLowerCase();
}
let typed = "";
let typedTimer: ReturnType<typeof setTimeout> | undefined;

/** Right opens a closed group or entry (focus stays) or moves into an open one; Left closes it or moves to the parent. */
function horizontal(node: HTMLElement, list: HTMLElement[], forward: boolean): void {
  const isGroup = node.matches(".ui-collapsible__trigger");
  const expandable = isGroup ? node : rowToggle(node);
  const expanded = expandable?.getAttribute("aria-expanded") === "true";
  if (forward) {
    if (expandable === null) return;
    if (!expanded) expandable.click();
    else list[list.indexOf(node) + 1]?.focus();
    return;
  }
  if (expandable !== null && expanded) {
    expandable.click();
    return;
  }
  if (isGroup) return;
  const parentItem = node.closest("li")?.parentElement?.closest("li")?.querySelector<HTMLElement>(".ui-nav__link");
  (parentItem ?? node.closest(".ui-nav__group")?.querySelector<HTMLElement>(".ui-collapsible__trigger"))?.focus();
}
function typeAhead(key: string, node: HTMLElement, list: HTMLElement[]): void {
  clearTimeout(typedTimer);
  typedTimer = setTimeout(() => (typed = ""), 600);
  typed += key.toLowerCase();
  const from = list.indexOf(node) + (typed.length === 1 ? 1 : 0);
  const ordered = [...list.slice(from), ...list.slice(0, from)];
  ordered.find((candidate) => labelOf(candidate).startsWith(typed))?.focus();
}

function onKey(event: KeyboardEvent): void {
  if (root.value === null || event.ctrlKey || event.metaKey || event.altKey) return;
  const list = items();
  const index = list.findIndex((node) => node === document.activeElement);
  const node = list[index];
  if (node === undefined) return;
  if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
    const step = event.key === "ArrowDown" ? index + 1 : index - 1;
    const target = event.key === "Home" ? 0 : event.key === "End" ? list.length - 1 : step;
    list[Math.max(0, Math.min(list.length - 1, target))]?.focus();
  } else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
    horizontal(node, list, (event.key === "ArrowRight") !== (getComputedStyle(root.value).direction === "rtl"));
  } else if (event.key.length === 1 && event.key !== " ") {
    typeAhead(event.key, node, list);
  } else return;
  event.preventDefault();
}
</script>

<!-- Outside the template: a comment beside <nav> would make a second root. -->
<!-- eslint-disable vuejs-accessibility/mouse-events-have-key-events -- focusin and focusout on the same element do what mouseover and mouseout do -->
<template>
  <nav ref="root" class="ui-nav" :class="{ 'ui-nav--collapsed': collapsed }" :aria-label="label" @keydown="onKey" @focusin="onFocusIn($event), showTip($event)" @focusout="leaveTip" @mouseover="showTip" @mouseout="leaveTip">
    <section v-for="group in shown" :key="group.id" class="ui-nav__group" :data-color="group.color" :aria-label="flat || collapsed ? groupName(group) : undefined">
      <div v-if="collapsed && (group.icon !== undefined || groupMark(group) !== undefined)" class="ui-nav__group-mark" :title="group.label" aria-hidden="true">
        <slot name="group-icon" :group="group"><UiNavIcon :icon="group.icon" /></slot>
        <span v-if="groupMark(group)" class="ui-nav__badge" :class="{ 'ui-nav__badge--dot': groupMark(group)?.kind === 'dot' }"><span aria-hidden="true">{{ groupMark(group)?.text }}</span></span>
      </div>
      <component
        :is="flat ? 'div' : UiCollapsible"
        v-bind="flat ? {} : { modelValue: isOpen(group.id), reveal: currentGroup === group.id, persistKey: persistKey === undefined ? undefined : `${persistKey}.${group.id}`, headingLevel: 2 }"
        @update:model-value="(value: boolean) => (opened[group.id] = value)"
      >
        <template v-if="!flat" #title>
          <span class="ui-nav__group-title">
            <slot name="group-icon" :group="group"><UiNavIcon :icon="group.icon" /></slot>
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
                  :title="tip(item, collapsed)"
                  :aria-current="current === item.id ? 'page' : undefined"
                  :aria-describedby="item.description === undefined ? undefined : descId(item)"
                  @click="onClick($event, item)"
                >
                  <slot name="icon" :item="item"><UiNavIcon :icon="item.icon" /></slot>
                  <span class="ui-nav__label">{{ item.label }}</span>
                  <template v-if="itemMark(item)">
                    <span class="ui-nav__badge" :class="{ 'ui-nav__badge--dot': itemMark(item)?.kind === 'dot' }">
                      <span aria-hidden="true">{{ itemMark(item)?.text }}</span>
                      <span class="ui-nav__sr">, {{ itemMark(item)?.name }}</span>
                    </span>
                  </template>
                  <span v-if="item.description !== undefined" :id="descId(item)" class="ui-nav__sr">{{ item.description }}</span>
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
                  <a class="ui-nav__link" :href="child.to" :title="tip(child, false)" :aria-current="current === child.id ? 'page' : undefined" :aria-describedby="child.description === undefined ? undefined : descId(child)" @click="onClick($event, child)">
                    <slot name="icon" :item="child"><UiNavIcon :icon="child.icon" /></slot>
                    <span class="ui-nav__label">{{ child.label }}</span>
                    <template v-if="ownMark(child)">
                      <span class="ui-nav__badge" :class="{ 'ui-nav__badge--dot': ownMark(child)?.kind === 'dot' }">
                        <span aria-hidden="true">{{ ownMark(child)?.text }}</span>
                        <span class="ui-nav__sr">, {{ ownMark(child)?.name }}</span>
                      </span>
                    </template>
                    <span v-if="child.description !== undefined" :id="descId(child)" class="ui-nav__sr">{{ child.description }}</span>
                  </a>
                </slot>
              </li>
            </ul>
          </li>
        </ul>
      </component>
    </section>
    <span v-if="tipText !== null" ref="tip" class="ui-tooltip__bubble ui-nav__tip" popover="manual" aria-hidden="true">{{ tipText }}</span>
  </nav>
</template>
