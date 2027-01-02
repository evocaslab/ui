<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from "vue";

import "./nav/nav.css";
import { useSwipe } from "./gestures/useSwipe";
import ShellIcon from "./nav/ShellIcon.vue";
import { normalizeMode, type MenuMode } from "./nav/rail";
import "./shell/appShell.css";
import { useShellText } from "./shell/shellText";
import { useNavReveal, type RevealSource } from "./shell/navReveal";
import { browserShellPrefsStore, useShellPrefs, type ShellPrefsStore, type ShellSide } from "./shell/shellPrefs";
import { ariaKeyshortcuts, useShortcuts } from "./shell/shortcuts";
import { resolveEdges, useBand, type ShellBands } from "./shell/useBand";
import type { VersionDetail } from "./shell/version";
import type { PinnedPages } from "./shell/pinnedPages";
import UiNavFooter from "./UiNavFooter.vue";
import UiPinnedLinks from "./UiPinnedLinks.vue";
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
 * then `status` (sync, notifications), `tools` (quick language/theme) and `user` (`UiUserMenu`; with
 * `userPlacement="menu"` it sits in the menu foot on desktop instead, and the slot gets `placement` and `collapsed`).
 * Landmarks and focus order: two skip links first ("Skip to content" to `mainId`, "Skip to menu" to the current entry,
 * opening the drawer first when the menu is one), then the bar (banner), the menu (a `group` named by `menuLabel`
 * around the `nav`, which is the landmark), then `main` (focusable with the skip link or `focusMain`). The drawer: Esc and the
 * scrim close it, focus moves in and returns to the button; it closes when `path` changes. While it is open, the skip
 * link, the bar, `main` and the rest of the page are `inert`, so Tab stays in the drawer (its close button and Esc
 * close it). A swipe on the open drawer towards its edge closes it too (the touch twin of the close button). Why 1024 px and not `UiNavDrawer`'s 768 px: the shell puts a rail and a full top bar (title, actions,
 * search, status, account) side by side, which needs more width than a page with a bare drawer; set `breakpoint` for
 * another split. The wide menu has four modes (`menu`: `full`, `compact` the icon rail, `hover`, `hidden`; the v1
 * names `expanded` and `rail` still work as aliases for one more minor version). `hover` keeps the icon rail in the
 * page and widens it over the page, never pushing the content, when the pointer rests on it (open after 150 ms, close
 * 300 ms after it left) or a keyboard focus enters it; its pin button (top of the widened menu) switches to `full`.
 * `hidden` takes the menu out of the page and puts the menu button in the bar. Wide, that button reveals the full menu as an overlay that
 * does not push or lock the page: hover (open after 150 ms, close 300 ms after the pointer left the button and the
 * panel) or keyboard focus opens it, a click or tap toggles it (no hover on touch), Enter on a revealed panel keeps it
 * open and moves in, Esc and a press outside close it, and no focus is trapped. Narrow it is the modal drawer. The mode is
 * remembered in this browser under `persistKey` (key `ui.shell.<persistKey>.v2`; the v1 key is read once), in the
 * store you pass as `prefs` (`ShellPrefsStore`, for example per user on a server), or controlled with `v-model:menu`
 * (or the older `collapsed`, which knows only compact and full). The foot has the mode chooser (four radio buttons in
 * a disclosure named "Menu: Compact"); the `[` key switches between the last two modes used (wide screens only). `bare` is the signed-out frame:
 * no menu, the bar keeps the brand and the tools, and the title when you give a `title` or the `title` slot (so a
 * narrow page can drop the menu and keep its heading). The page behind the bar is transparent: `--ui-shell-bg` colours
 * the bar only, `--ui-shell-page-bg` the page (default transparent, so a gradient body shows and axe sees the real
 * background). The footer shows the short version; its tooltip holds the full build stamp; `updateAvailable` puts a dot on its About row. A Vuetify app maps `--ui-shell-bg` and `--ui-shell-rail-bg` to its surface (`rgb(var(--v-theme-surface))`). `embedded` is for a framed preview inside another page: the bar, menu
 * and main drop their page landmarks (banner, complementary, main) so the host page keeps its own. Add `RouteAnnouncer` yourself, it needs your route.
 * `contentWidth` limits the page column: `full` (default), `reading` (`--ui-shell-reading-width`, 48rem) or `form`
 * (`--ui-shell-form-width`, 36rem); an app sets it per route. The `notice` slot is in the grid under the bar and is not
 * sticky: a sticky banner in it sticks at `top: 0` and slides under the sticky bar, so give it `top` = the bar height.
 * Bands: `bands` (`{ tablet: 600, desktop: 1024 }`; `breakpoint` is the older name of `bands.desktop`). Under `tablet` it is a
 * phone (the drawer and the tab bar); from `tablet` to under `desktop` a tablet: the menu is the `hover` icon rail whatever
 * the saved mode (a `hidden` menu stays hidden); from `desktop` the wide layout. `side="end"` puts the menu on the end side
 * (mirrored with logical properties, so right-to-left flips it again); the DOM and focus order do not change. `sides` lists the
 * sides a user may choose: with both, the foot's mode chooser gets a "Menu side" choice, remembered with the mode (`prefs`)
 * and applied at every width; `side` is then the side until the user chooses. With one, the menu stays on it. Without
 * `sides` there is no choice and a stored side is ignored. `tabs` (from
 * `navTabs(groups)`: the entries with `tabbar: true`) builds the phone tab bar from the same definition as the menu,
 * `tabActive` is the current id, `tab-icon` draws an icon, `navigate` is a click; a `tabbar` slot replaces it.
 * `menuBadge` marks the menu button in the bar for things waiting inside the menu: a number above 0 is a count (capped `99+`),
 * `true` a dot, `0`, `false` or nothing no mark; `menuBadgeLabel` ("3 unread") is added to the button's accessible name, the mark itself is
 * `aria-hidden` (without a label a count is read as the number, a dot is silent).
 * `pinned` (from `usePinnedPages`) puts the "Pinned pages" group at the top of the menu; it is not drawn while there
 * are no pins, and not in the icon rail (the palette still offers them).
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
    sides?: readonly ("start" | "end")[] | undefined;
    tabs?: readonly TabBarItem[] | undefined;
    tabActive?: string | undefined;
    collapsed?: boolean | undefined;
    menu?: MenuMode | undefined;
    persistKey?: string;
    prefs?: ShellPrefsStore | undefined;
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
    userPlacement?: "bar" | "menu";
    menuBadge?: number | boolean | undefined;
    menuBadgeLabel?: string | undefined;
    pinned?: PinnedPages | undefined;
  }>(),
  {
    title: undefined,
    bare: false,
    breakpoint: undefined,
    bands: undefined,
    side: "start",
    sides: undefined,
    tabs: undefined,
    tabActive: undefined,
    collapsed: undefined,
    menu: undefined,
    persistKey: "nav",
    prefs: undefined,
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
    userPlacement: "bar",
    menuBadge: undefined,
    menuBadgeLabel: undefined,
    pinned: undefined,
  },
);
const emit = defineEmits<{ "update:collapsed": [value: boolean]; "update:menu": [value: MenuMode]; about: []; search: []; navigate: [item: TabBarItem] }>();
defineSlots<{
  brand?: (props: { variant: "auto" | "mark" | "full" }) => unknown;
  title?: () => unknown;
  actions?: () => unknown;
  status?: () => unknown;
  tools?: () => unknown;
  user?: (props: { placement: "bar" | "menu"; collapsed: boolean }) => unknown;
  nav?: (props: { collapsed: boolean }) => unknown;
  rail?: (props: { collapsed: boolean }) => unknown;
  notice?: () => unknown;
  default?: () => unknown;
  footer?: () => unknown;
  tabbar?: () => unknown;
  "tab-icon"?: (props: { item: TabBarItem }) => unknown;
}>();
const text = useShellText();
/** The mark on the menu button: `undefined` none, `""` a dot, else the (capped) count. */
const menuMark = computed<string | undefined>(() => {
  const badge = props.menuBadge;
  if (badge === true) return "";
  if (typeof badge === "number" && badge > 0) return badge > 99 ? "99+" : String(badge);
  return undefined;
});
const menuButtonName = computed(() => {
  if (menuMark.value === undefined) return text.navOpen;
  const label = props.menuBadgeLabel ?? (menuMark.value === "" ? undefined : menuMark.value);
  return label === undefined ? text.navOpen : `${text.navOpen}, ${label}`;
});
const band = useBand(resolveEdges(props.bands, props.breakpoint));
/** A phone: the menu is a modal drawer. */
const narrow = computed(() => band.value === "phone");
const tablet = computed(() => band.value === "tablet");
/** The sides the user may choose; undefined when the app gives none (then `side` alone rules). */
const allowedSides = computed(() => (props.sides === undefined || props.sides.length === 0 ? undefined : [...new Set(props.sides)]));
/** The side without a choice of the user: `side`, unless `sides` excludes it. */
const appSide = computed<ShellSide>(() => (allowedSides.value === undefined || allowedSides.value.includes(props.side) ? props.side : (allowedSides.value[0] ?? props.side)));
const prefs = useShellPrefs(props.prefs ?? browserShellPrefsStore(props.persistKey), { side: appSide.value });
/** Where the menu is drawn: the user's choice while `sides` allows it. */
const shownSide = computed(() => (allowedSides.value?.includes(prefs.prefs.value.side) === true ? prefs.prefs.value.side : appSide.value));
const railId = `ui-shell-rail-${useId()}`;
const open = ref(false);
const main = ref<HTMLElement | null>(null);
const panel = ref<HTMLElement | null>(null);
const burger = ref<HTMLButtonElement | null>(null);

/** `menu` wins, then the older `collapsed`, then the remembered mode; the v1 names are mapped to the new ones. */
const mode = computed(() => {
  if (props.menu !== undefined) return normalizeMode(props.menu);
  if (props.collapsed !== undefined) return props.collapsed ? "compact" : "full";
  return prefs.prefs.value.mode;
});
/** The mode before this one, for the `[` key (null until the mode changed once). */
const previous = ref<"full" | "compact" | "hover" | "hidden" | null>(null);
watch(mode, (_now, before) => void (previous.value = before));
/** The menu is an off-canvas drawer: always when narrow, and when wide in `hidden` mode. */
const hiddenWide = computed(() => mode.value === "hidden" && !narrow.value);
const drawer = computed(() => narrow.value || hiddenWide.value);
/**
 * Swipe the open drawer towards the edge it came from to close it: the touch twin of the close button and Esc. Only the
 * closing direction counts; the drag follows the finger, a far or fast flick commits. Links and buttons do not block it
 * (a drag that starts on a link moves the panel and the click that follows is dropped).
 */
function slideDirection(): number {
  const read = panel.value ? Number.parseFloat(getComputedStyle(panel.value).getPropertyValue("--ui-shell-slide")) : Number.NaN;
  return Number.isNaN(read) ? (shownSide.value === "end" ? 1 : -1) : read;
}
const closeSwipe = (): "previous" | "next" => (slideDirection() < 0 ? "next" : "previous");
const swipe = useSwipe(
  panel,
  {
    canMove: (direction) => open.value && drawer.value && direction === closeSwipe(),
    onCommit: (direction) => {
      if (open.value && drawer.value && direction === closeSwipe()) closeDrawer();
    },
  },
  { ignore: "input, select, textarea, [contenteditable='true']" },
);
const swipeStyle = computed(() => {
  if (!swipe.dragging.value || !open.value || !drawer.value) return undefined;
  const raw = swipe.offset.value;
  const offset = slideDirection() < 0 ? Math.min(0, raw) : Math.max(0, raw);
  return { transform: `translateX(${offset}px)`, transition: "none" };
});
/** What is drawn: a tablet shows the `hover` icon rail unless the menu is hidden; otherwise the user's mode. */
const shown = computed(() => (tablet.value && mode.value !== "hidden" ? "hover" : mode.value));
/**
 * `compact` and `hover` keep the narrow icon column in the page; the drawer is always the full menu. `bare` draws no
 * menu, so it keeps no column either: the page would land in it.
 */
const iconColumn = computed(() => (shown.value === "compact" || shown.value === "hover") && !narrow.value && !props.bare);
const hoverWide = computed(() => shown.value === "hover" && !narrow.value && !props.bare);
/** Hover mode: the icon rail is widened over the page by the pointer resting on it or by keyboard focus. */
const peek = ref(false);
/** What the menu shows now: icons only, unless the hover mode widened it. */
const railCollapsed = computed(() => iconColumn.value && !peek.value);
/** `userPlacement="menu"` puts the `user` slot in the menu foot, on desktop with the menu in the page only. */
const userInMenu = computed(() => props.userPlacement === "menu" && !tablet.value && !drawer.value && !props.bare);
const showAbout = computed(() => props.aboutButton ?? props.version !== undefined);
/** While the modal drawer is open (narrow), everything outside it is inert, so Tab stays in the drawer. */
const outside = computed(() => (open.value && !hiddenWide.value ? true : undefined));
/** Hidden and wide: the panel is an overlay that hover or focus on the menu button opens; it is not modal. */
const reveal = useNavReveal({
  active: hiddenWide,
  open,
  show: (source) => void openDrawer(source, false),
  hide: () => closeDrawer(panel.value?.contains(document.activeElement) === true),
  inside: (node) => node instanceof Node && (panel.value?.contains(node) === true || burger.value?.contains(node) === true),
});

function hidePeek(): void {
  peeker.cancel();
  peek.value = false;
  peeker.source.value = null;
}
const peeker = useNavReveal({
  active: hoverWide,
  open: peek,
  show: (source) => {
    peek.value = true;
    peeker.source.value = source;
  },
  hide: hidePeek,
  inside: (node) => node instanceof Node && panel.value?.contains(node) === true,
});
watch(hoverWide, (on) => {
  if (!on) hidePeek();
});

function setMenu(next: MenuMode): void {
  reveal.cancel();
  peeker.cancel();
  const value = normalizeMode(next);
  prefs.set({ mode: value });
  emit("update:menu", value);
  if (value !== "hidden") emit("update:collapsed", value !== "full");
}
function setSide(next: ShellSide): void {
  prefs.set({ side: next });
}
/** The pin of the widened hover menu: it stays open and pushes the page. */
function pinMenu(): void {
  setMenu("full");
}
useShortcuts([
  {
    id: "shell-menu-mode",
    label: text.navModeShortcut,
    group: text.navMenu,
    keys: "[",
    when: () => !narrow.value && !tablet.value && !props.bare,
    run: () => setMenu(previous.value ?? (mode.value === "full" ? "compact" : "full")),
  },
]);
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
    // A hidden menu opened by hover never took the focus, so it does not move it.
    closeDrawer(!hiddenWide.value || panel.value?.contains(document.activeElement) === true);
  }
}
// A move to another page and a wider window close the drawer (without taking the focus from the new page).
watch(
  () => props.path,
  () => {
    closeDrawer(false);
    hidePeek();
  },
);
// A controlled mode is remembered too, so the app's own switch (a shortcut, a setting) survives a reload.
watch(
  () => props.menu,
  (value) => {
    reveal.cancel();
    peeker.cancel();
    if (value !== undefined) prefs.set({ mode: normalizeMode(value) });
  },
);
// A drawer that is gone (a wider window, or `bare`, which draws no menu) must not stay open: the page would stay inert.
watch(
  () => drawer.value && !props.bare,
  (shows) => {
    if (!shows) closeDrawer(false);
  },
);

/** A pin may point at the page already shown (another view of it), which `path` alone would not close the drawer for. */
function openPin(location: string): void {
  props.pinned?.links.value.navigate(location);
  closeDrawer(false);
}

function focusMain(): void {
  main.value?.focus({ preventScroll: true });
}
/** "Skip to menu": the current entry (else the first link); a closed drawer or hidden menu opens first. */
async function focusMenu(): Promise<void> {
  if (drawer.value && !open.value) await openDrawer("click", false);
  await nextTick();
  const links = panel.value?.querySelectorAll<HTMLElement>(".ui-nav__link") ?? [];
  const target = [...links].find((link) => link.getAttribute("aria-current") === "page") ?? links[0] ?? panel.value?.querySelector<HTMLElement>("a, button");
  target?.focus();
}
defineExpose({ focusMain, focusMenu, closeDrawer, setMenu });
</script>

<template>
  <div
    class="ui-shell"
    :class="{ 'ui-shell--narrow': narrow, 'ui-shell--tablet': tablet, 'ui-shell--end': shownSide === 'end', 'ui-shell--drawer': drawer, 'ui-shell--hidden': hiddenWide, 'ui-shell--bare': bare, 'ui-shell--collapsed': iconColumn, 'ui-shell--hover': hoverWide, 'ui-shell--peek': peek && hoverWide, 'ui-shell--open': open }"
    @keydown="onKey">
    <a class="ui-shell__skip" :href="`#${mainId}`" :inert="outside" @click.prevent="focusMain">{{ text.skipToContent }}</a>
    <a v-if="!bare" class="ui-shell__skip" :href="`#${railId}`" :inert="outside" data-testid="shell-skip-menu" @click.prevent="focusMenu">{{ text.skipToMenu }}</a>
    <component :is="embedded ? 'div' : 'header'" class="ui-shell__bar" :inert="outside">
      <button
        v-if="!bare && drawer"
        ref="burger"
        type="button"
        class="ui-shell__button"
        data-testid="shell-menu-open"
        :aria-label="menuButtonName"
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
        <span v-if="menuMark !== undefined" class="ui-shell__mark" :class="{ 'ui-shell__mark--dot': menuMark === '' }" data-testid="shell-menu-mark" aria-hidden="true">{{ menuMark }}</span>
      </button>
      <div v-if="bare || drawer" class="ui-shell__brand"><slot name="brand" :variant="bare ? 'auto' : 'mark'" /></div>
      <div v-if="!bare || $slots['title'] || title !== undefined" class="ui-shell__heading">
        <slot name="title"><p class="ui-shell__title" data-testid="shell-title">{{ title }}</p></slot>
      </div>
      <div v-if="$slots['actions']" class="ui-shell__actions"><slot name="actions" /></div>
      <button v-if="search" type="button" class="ui-shell__search" data-testid="shell-search" :aria-keyshortcuts="searchKeys === undefined ? undefined : ariaKeyshortcuts(searchKeys)" @click="emit('search')">
        <ShellIcon name="search" />
        <span class="ui-shell__search-label">{{ text.searchOpen }}</span>
        <kbd v-if="searchKeys !== undefined" class="ui-shell__search-keys" aria-hidden="true">{{ searchKeys }}</kbd>
      </button>
      <div class="ui-shell__tools"><slot name="status" /><slot name="tools" /><slot v-if="!userInMenu" name="user" placement="bar" :collapsed="false" /></div>
    </component>
    <div v-if="$slots['notice']" class="ui-shell__notice" :inert="outside"><slot name="notice" /></div>
    <!-- Hidden (wide): no menu in the page until the bar's button opens it as the drawer. -->
    <div v-if="!bare && (!hiddenWide || open)" class="ui-shell__nav" data-testid="shell-nav">
      <button v-if="open && !hiddenWide" type="button" class="ui-shell__scrim" tabindex="-1" :aria-label="text.navClose" @click="closeDrawer()" />
      <div
        :id="railId"
        ref="panel"
        class="ui-shell__rail"
        role="region"
        :aria-label="menuLabel ?? text.navMenu"
        :inert="drawer && !open ? true : undefined"
        :style="swipeStyle"
        @pointerenter="reveal.enter($event); peeker.enter($event)"
        @pointerleave="reveal.leave($event); peeker.leave($event)"
        @pointerdown="peeker.press()"
        @focusin="peeker.focus()"
        @focusout="reveal.focusout($event); peeker.focusout($event)">
        <div class="ui-shell__rail-head">
          <slot name="brand" :variant="railCollapsed ? 'mark' : 'full'" />
          <button v-if="peek && hoverWide && !tablet" type="button" class="ui-shell__button ui-shell__pin" data-testid="shell-pin" :aria-label="text.navPin" :title="text.navPin" @click="pinMenu">
            <ShellIcon name="pin" />
          </button>
        </div>
        <div class="ui-shell__rail-body">
          <UiPinnedLinks v-if="pinned !== undefined && !railCollapsed" v-bind="pinned.links.value" group :navigate="openPin" />
          <slot name="nav" :collapsed="railCollapsed" />
        </div>
        <div class="ui-shell__rail-foot">
          <slot name="rail" :collapsed="railCollapsed" />
          <slot v-if="userInMenu" name="user" placement="menu" :collapsed="railCollapsed" />
          <UiNavFooter
            :version="version"
            :about="showAbout"
            :collapsed="railCollapsed"
            :collapsible="false"
            :mode="narrow || tablet ? undefined : mode"
            :side="shownSide"
            :sides="allowedSides"
            :update-available="updateAvailable"
            @about="emit('about')"
            @update:mode="setMenu"
            @update:side="setSide" />
        </div>
        <!-- Last in the DOM: the first Tab stop of an opened drawer is the menu; CSS places the button at the top. -->
        <button v-if="drawer" type="button" class="ui-shell__button ui-shell__close" data-testid="shell-menu-close" :aria-label="text.navClose" @click="closeDrawer()">
          <ShellIcon name="close" />
        </button>
      </div>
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
