<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from "vue";

import "./nav/nav.css";
import ShellIcon from "./nav/ShellIcon.vue";
import { useRailMode, type MenuMode } from "./nav/rail";
import "./shell/appShell.css";
import { useShellText } from "./shell/shellText";
import { useNavReveal, type RevealSource } from "./shell/navReveal";
import { resolveEdges, useBand, type ShellBands } from "./shell/useBand";
import type { VersionDetail } from "./shell/version";
import UiNavFooter from "./UiNavFooter.vue";
import UiTabBar, { type TabBarItem } from "./UiTabBar.vue";

/**
 * The frame of every signed-in screen: one top bar and one menu that work together. Wide (from `breakpoint`, default
 * 1024 px) the menu is a left rail with its own header (the brand), the entries and the foot (`UiNavFooter`: version
 * and About, the collapse control); the bar has no menu button. Narrow, the rail becomes an off-canvas drawer opened by
 * the menu button at the start of the bar, which shows the brand mark. The rail header and the bar have the same height
 * and border, so the brand and the title sit on one line. Only one control toggles the menu per width: the bar's
 * button when narrow, the rail's collapse control when wide.
 * Bar, left to right: menu button (narrow), brand (narrow or `bare`), the `title` (a page title or breadcrumb;
 * default: `title` as a paragraph, not a heading, the page keeps its own h1), the `actions` slot (page actions), the
 * search button (`search`, emits `search`; open `UiCommandPalette` from it; `searchKeys` shows the shortcut),
 * then `status` (sync, notifications), `tools` (quick language/theme) and `user` (`UiUserMenu`).
 * Landmarks and focus order: a skip link first (`mainId`), then the bar (banner), the menu (`aside` named by
 * `menuLabel`, holding the `nav`), then `main` (focusable with the skip link or `focusMain`). The drawer: Esc and the
 * scrim close it, focus moves in and returns to the button; it closes when `path` changes. While it is open, the skip
 * link, the bar, `main` and the rest of the page are `inert`, so Tab stays in the drawer (its close button and Esc
 * close it). Why 1024 px and not `UiNavDrawer`'s 768 px: the shell puts a rail and a full top bar (title, actions,
 * search, status, account) side by side, which needs more width than a page with a bare drawer; set `breakpoint` for
 * another split. The wide menu has three modes (`menu`: `expanded`, `rail` the icon rail, `hidden`): `hidden` takes the
 * menu out of the page and puts the menu button in the bar. Wide, that button reveals the full menu as an overlay that
 * does not push or lock the page: hover (open after 150 ms, close 300 ms after the pointer left the button and the
 * panel) or keyboard focus opens it, a click or tap toggles it (no hover on touch), Enter on a revealed panel keeps it
 * open and moves in, Esc and a press outside close it, and no focus is trapped. Narrow it is the modal drawer. The mode is
 * remembered in this browser under `persistKey` (an older stored collapsed state reads as `rail` or `expanded`), or
 * controlled with `v-model:menu` (or the older `collapsed`, which knows only rail and expanded). The foot control
 * switches expanded and rail; `hidden` is the app's choice (a shortcut or a setting: `v-model:menu` or the exposed
 * `setMenu`). `bare` is the signed-out frame:
 * no menu, the bar keeps the brand and the tools, and the title when you give a `title` or the `title` slot (so a
 * narrow page can drop the menu and keep its heading). The page behind the bar is transparent: `--ui-shell-bg` colours
 * the bar only, `--ui-shell-page-bg` the page (default transparent, so a gradient body shows and axe sees the real
 * background). The footer shows the short version; its tooltip holds the full build stamp; `updateAvailable` puts a dot on its About row. A Vuetify app maps `--ui-shell-bg` and `--ui-shell-rail-bg` to its surface (`rgb(var(--v-theme-surface))`). `embedded` is for a framed preview inside another page: the bar, menu
 * and main drop their page landmarks (banner, complementary, main) so the host page keeps its own. Add `RouteAnnouncer` yourself, it needs your route.
 * `contentWidth` limits the page column: `full` (default), `reading` (`--ui-shell-reading-width`, 48rem) or `form`
 * (`--ui-shell-form-width`, 36rem); an app sets it per route. The `notice` slot is in the grid under the bar and is not
 * sticky: a sticky banner in it sticks at `top: 0` and slides under the sticky bar, so give it `top` = the bar height.
 * Bands: `bands` (`{ tablet: 600, desktop: 1024 }`; `breakpoint` is the older name of `bands.desktop`). Under `tablet` it is a
 * phone (the drawer and the tab bar), from `tablet` to under `desktop` a tablet (the icon rail stays in the page; hover,
 * keyboard focus or the menu button widens it over the page, Esc and a press outside close it), from `desktop` the
 * wide layout. `side="end"` puts the menu on the end side (mirrored with logical properties, so right-to-left flips
 * it again); the DOM and focus order do not change. `tabs` (from `navTabs(groups)`: the entries with `tabbar: true`) builds
 * the phone tab bar from the same definition as the menu, `tabActive` is the current id, `tab-icon` draws an icon,
 * `navigate` is a click; a `tabbar` slot replaces it.
 * Slots: `brand` (scoped `variant`: `auto`, `mark`, `full`), `title`, `actions`, `status`, `tools`, `user`, `nav`
 * (scoped `collapsed`), `rail` (above the foot, scoped `collapsed`), `notice` (a banner under the bar), default
 * (the page), `footer` (under the page), `tabbar` (a `UiTabBar`, shown fixed to the bottom only below `breakpoint`,
 * never when `bare`; the page gets room under it). Style with `--ui-shell-*` variables (see the catalog).
 */
const props = withDefaults(
  defineProps<{
    title?: string | undefined;
    bare?: boolean;
    breakpoint?: number | undefined;
    bands?: ShellBands | undefined;
    side?: "start" | "end";
    tabs?: readonly TabBarItem[] | undefined;
    tabActive?: string | undefined;
    collapsed?: boolean | undefined;
    menu?: MenuMode | undefined;
    persistKey?: string;
    version?: VersionDetail | undefined;
    aboutButton?: boolean | undefined;
    updateAvailable?: boolean;
    search?: boolean;
    searchKeys?: string | undefined;
    path?: string | undefined;
    mainId?: string;
    menuLabel?: string | undefined;
    embedded?: boolean;
    contentWidth?: "full" | "reading" | "form";
  }>(),
  {
    title: undefined,
    bare: false,
    breakpoint: undefined,
    bands: undefined,
    side: "start",
    tabs: undefined,
    tabActive: undefined,
    collapsed: undefined,
    menu: undefined,
    persistKey: "nav",
    version: undefined,
    aboutButton: undefined,
    updateAvailable: false,
    search: false,
    searchKeys: undefined,
    path: undefined,
    mainId: "main",
    menuLabel: undefined,
    embedded: false,
    contentWidth: "full",
  },
);
const emit = defineEmits<{ "update:collapsed": [value: boolean]; "update:menu": [value: MenuMode]; about: []; search: []; navigate: [item: TabBarItem] }>();
defineSlots<{
  brand?: (props: { variant: "auto" | "mark" | "full" }) => unknown;
  title?: () => unknown;
  actions?: () => unknown;
  status?: () => unknown;
  tools?: () => unknown;
  user?: () => unknown;
  nav?: (props: { collapsed: boolean }) => unknown;
  rail?: (props: { collapsed: boolean }) => unknown;
  notice?: () => unknown;
  default?: () => unknown;
  footer?: () => unknown;
  tabbar?: () => unknown;
  "tab-icon"?: (props: { item: TabBarItem }) => unknown;
}>();
const text = useShellText();
const band = useBand(resolveEdges(props.bands, props.breakpoint));
/** A phone: the menu is a modal drawer. */
const narrow = computed(() => band.value === "phone");
const tablet = computed(() => band.value === "tablet");
const rail = useRailMode(props.persistKey);
const railId = `ui-shell-rail-${useId()}`;
const open = ref(false);
const main = ref<HTMLElement | null>(null);
const panel = ref<HTMLElement | null>(null);
const burger = ref<HTMLButtonElement | null>(null);

/** `menu` wins, then the older `collapsed`, then the remembered mode. */
const mode = computed<MenuMode>(() => {
  if (props.menu !== undefined) return props.menu;
  if (props.collapsed !== undefined) return props.collapsed ? "rail" : "expanded";
  return rail.mode.value;
});
/** The menu is an off-canvas drawer: always when narrow, and when wide in `hidden` mode. */
const hiddenWide = computed(() => mode.value === "hidden" && !narrow.value);
const drawer = computed(() => narrow.value || hiddenWide.value);
/** A tablet with a menu in the page: the icon rail, which widens over the page on hover, focus or the menu button. */
const tabletRail = computed(() => tablet.value && !hiddenWide.value);
/** The icon rail takes the narrow grid column: the user's `rail` mode on a desktop, always on a tablet. */
const railBox = computed(() => !narrow.value && !hiddenWide.value && (mode.value === "rail" || tablet.value));
/** The entries show as icons only: the rail box, except while a tablet's overlay is open. */
const railCollapsed = computed(() => railBox.value && !(tabletRail.value && open.value));
const showAbout = computed(() => props.aboutButton ?? props.version !== undefined);
/** While the modal drawer is open (narrow), everything outside it is inert, so Tab stays in the drawer. */
const outside = computed(() => (open.value && narrow.value ? true : undefined));
/** Hidden and wide, or a tablet's rail: the panel is an overlay that hover or focus opens; it is not modal. */
const reveal = useNavReveal({
  active: computed(() => hiddenWide.value || tabletRail.value),
  open,
  show: (source) => void openDrawer(source, false),
  hide: () => closeDrawer(panel.value?.contains(document.activeElement) === true),
  inside: (node) => node instanceof Node && (panel.value?.contains(node) === true || burger.value?.contains(node) === true),
});
/** A tablet's rail is in the page, so focus inside it (the keyboard) opens the overlay; a press does not. */
function onPanelFocus(): void {
  if (tabletRail.value) reveal.focus();
}
function onPanelPress(): void {
  if (tabletRail.value) reveal.press();
}

function setMenu(next: MenuMode): void {
  rail.mode.value = next;
  emit("update:menu", next);
  if (next !== "hidden") emit("update:collapsed", next === "rail");
}
function toggleRail(): void {
  setMenu(mode.value === "rail" ? "expanded" : "rail");
}
async function openDrawer(source: RevealSource = "click", focusIn = true): Promise<void> {
  open.value = true;
  reveal.source.value = source;
  if (!focusIn) return;
  await nextTick();
  panel.value?.querySelector<HTMLElement>("a, button")?.focus();
}
function closeDrawer(returnFocus = true): void {
  reveal.cancel();
  if (!open.value) return;
  open.value = false;
  reveal.source.value = null;
  if (returnFocus) void nextTick(() => reveal.restoreFocus(burger.value));
}
/** The menu button: a click opens or closes; on a panel that hover or focus opened it keeps it open and goes in. */
async function onMenuButton(): Promise<void> {
  if (reveal.pin()) {
    await nextTick();
    panel.value?.querySelector<HTMLElement>("a, button")?.focus();
  } else if (open.value) closeDrawer();
  else await openDrawer();
}
function onKey(event: KeyboardEvent): void {
  if (event.key === "Escape" && open.value) {
    event.stopPropagation();
    closeDrawer();
  }
}
// A move to another page and a wider window close the drawer (without taking the focus from the new page).
watch(
  () => props.path,
  () => closeDrawer(false),
);
// A controlled mode is remembered too, so the app's own switch (a shortcut, a setting) survives a reload.
watch(
  () => props.menu,
  (value) => {
    if (value !== undefined) rail.mode.value = value;
  },
);
watch(band, () => {
  open.value = false;
});
watch(hiddenWide, () => {
  open.value = false;
});

function focusMain(): void {
  main.value?.focus({ preventScroll: true });
}
defineExpose({ focusMain, closeDrawer, setMenu });
</script>

<template>
  <div
    class="ui-shell"
    :class="{
      'ui-shell--narrow': narrow,
      'ui-shell--tablet': tabletRail,
      'ui-shell--end': side === 'end',
      'ui-shell--drawer': drawer,
      'ui-shell--hidden': hiddenWide,
      'ui-shell--bare': bare,
      'ui-shell--collapsed': railBox,
      'ui-shell--icons': railCollapsed,
      'ui-shell--open': open,
    }"
    @keydown="onKey">
    <a class="ui-shell__skip" :href="`#${mainId}`" :inert="outside" @click.prevent="focusMain">{{ text.skipToContent }}</a>
    <component :is="embedded ? 'div' : 'header'" class="ui-shell__bar" :inert="outside">
      <button
        v-if="!bare && (drawer || tabletRail)"
        ref="burger"
        type="button"
        class="ui-shell__button"
        data-testid="shell-menu-open"
        :aria-label="text.navOpen"
        :aria-expanded="open"
        :aria-controls="railId"
        @click="onMenuButton"
        @pointerenter="reveal.enter"
        @pointerleave="reveal.leave"
        @pointerdown="reveal.press"
        @focus="reveal.focus"
        @focusout="reveal.focusout"
      >
        <ShellIcon name="menu" />
      </button>
      <div v-if="bare || drawer" class="ui-shell__brand"><slot name="brand" :variant="bare ? 'auto' : 'mark'" /></div>
      <div v-if="!bare || $slots['title'] || title !== undefined" class="ui-shell__heading">
        <slot name="title"><p class="ui-shell__title" data-testid="shell-title">{{ title }}</p></slot>
      </div>
      <div v-if="$slots['actions']" class="ui-shell__actions"><slot name="actions" /></div>
      <button v-if="search" type="button" class="ui-shell__search" data-testid="shell-search" @click="emit('search')">
        <ShellIcon name="search" />
        <span class="ui-shell__search-label">{{ text.searchOpen }}</span>
        <kbd v-if="searchKeys !== undefined" class="ui-shell__search-keys" aria-hidden="true">{{ searchKeys }}</kbd>
      </button>
      <div class="ui-shell__tools"><slot name="status" /><slot name="tools" /><slot name="user" /></div>
    </component>
    <div v-if="$slots['notice']" class="ui-shell__notice" :inert="outside"><slot name="notice" /></div>
    <!-- Hidden (wide): no menu in the page until the bar's button opens it as the drawer. -->
    <div v-if="!bare && (!hiddenWide || open)" class="ui-shell__nav" data-testid="shell-nav">
      <button v-if="open && narrow" type="button" class="ui-shell__scrim" tabindex="-1" :aria-label="text.navClose" @click="closeDrawer()" />
      <component
        :is="embedded ? 'div' : 'aside'"
        :id="railId"
        ref="panel"
        class="ui-shell__rail"
        :role="embedded ? 'group' : undefined"
        :aria-label="menuLabel ?? text.navMenu"
        :inert="drawer && !open ? true : undefined"
        @pointerenter="reveal.enter"
        @pointerleave="reveal.leave"
        @pointerdown="onPanelPress"
        @focusin="onPanelFocus"
        @focusout="reveal.focusout">
        <div class="ui-shell__rail-head"><slot name="brand" :variant="railCollapsed ? 'mark' : 'full'" /></div>
        <div class="ui-shell__rail-body"><slot name="nav" :collapsed="railCollapsed" /></div>
        <div class="ui-shell__rail-foot">
          <slot name="rail" :collapsed="railCollapsed" />
          <UiNavFooter :version="version" :about="showAbout" :collapsed="railCollapsed" :collapsible="!drawer && !tablet" :update-available="updateAvailable" @about="emit('about')" @toggle="toggleRail" />
        </div>
        <!-- Last in the DOM: the first Tab stop of an opened drawer is the menu; CSS places the button at the top. -->
        <button v-if="drawer" type="button" class="ui-shell__button ui-shell__close" data-testid="shell-menu-close" :aria-label="text.navClose" @click="closeDrawer()">
          <ShellIcon name="close" />
        </button>
      </component>
    </div>
    <component :is="embedded ? 'div' : 'main'" :id="mainId" ref="main" tabindex="-1" class="ui-shell__main" :class="contentWidth === 'full' ? undefined : `ui-shell__main--${contentWidth}`" :inert="outside"><slot /></component>
    <div v-if="$slots['footer']" class="ui-shell__footer" :inert="outside"><slot name="footer" /></div>
    <div v-if="($slots['tabbar'] || (tabs !== undefined && tabs.length > 0)) && narrow && !bare" class="ui-shell__tabbar" data-testid="shell-tabbar" :inert="outside">
      <slot name="tabbar">
        <UiTabBar :items="tabs ?? []" :active="tabActive" :label="text.navTabs" @navigate="emit('navigate', $event)">
          <template #icon="{ item }"><slot name="tab-icon" :item="item" /></template>
        </UiTabBar>
      </slot>
    </div>
  </div>
</template>
