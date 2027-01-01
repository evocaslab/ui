<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";

import "./nav/nav.css";
import "./shell/shell.css";
import ShellIcon from "./nav/ShellIcon.vue";
import { normalizeMode } from "./nav/rail";
import type { MenuMode } from "./nav/rail";
import type { ShellSide } from "./shell/shellPrefs";
import { useShellText } from "./shell/shellText";
import type { VersionDetail } from "./shell/version";

/**
 * The foot of the menu: two quiet rows that line up with the entries of `UiNav` (same height, same icon column).
 * Row one is the About button: an info icon and the version as one short line ("v0.1.0", truncated with an ellipsis
 * when the rail is narrow); the build and the date are in its tooltip and in the About dialog, never wrapped into the
 * menu. It emits `about`; open `UiAboutDialog` from it. Row two is the collapse control (a menu-open icon and
 * "Collapse the menu") that emits `toggle`; hide it with `:collapsible="false"` when the top bar owns the toggle.
 * With `mode` (the shell passes it) row two is the mode chooser instead: a disclosure named "Menu: Compact" that opens a
 * group of four radio buttons (Full, Compact, Hover, Hidden) and emits `update:mode`; Esc closes it and returns the focus.
 * With `sides` naming both (and `mode`) the same popover has a second group, "Menu side" (`side` is the checked one,
 * `update:side` the choice), labelled Left and Right as the page's text direction draws them.
 * Collapsed (the icon rail) only the icons stay, each with its accessible name and a tooltip. Without `version` the
 * About row reads "About"; `:about="false"` drops the row. Put it in the foot of the menu panel, after `UiNav`.
 * `updateAvailable` puts a dot on the About row and adds "Update available" to its name.
 * Texts come from `uiShellConfigKey`; override one with `aboutLabel`.
 */
const props = withDefaults(
  defineProps<{
    version?: VersionDetail | undefined;
    collapsed?: boolean;
    collapsible?: boolean;
    about?: boolean;
    aboutLabel?: string | undefined;
    updateAvailable?: boolean;
    mode?: MenuMode | undefined;
    side?: "start" | "end";
    sides?: readonly ("start" | "end")[] | undefined;
  }>(),
  { version: undefined, collapsed: false, collapsible: true, about: true, aboutLabel: undefined, updateAvailable: false, mode: undefined, side: "start", sides: undefined },
);
const emit = defineEmits<{ about: []; toggle: []; "update:mode": [value: "full" | "compact" | "hover" | "hidden"]; "update:side": [value: "start" | "end"] }>();
const text = useShellText();

const aboutName = computed(() => props.aboutLabel ?? text.navAbout);
const shortVersion = computed(() => (props.version === undefined ? undefined : `v${props.version.version.replace(/^v/i, "")}`));
/** The full build line for the tooltip: version, then the commit and the date when the app gives them. */
const detail = computed(() =>
  props.version === undefined ? undefined : [shortVersion.value, props.version.build, props.version.date].filter((part) => part !== undefined && part !== "").join(" · "),
);
// The accessible name starts with the visible text (WCAG 2.5.3) and adds the purpose.
const aboutBase = computed(() => (shortVersion.value === undefined ? aboutName.value : `${shortVersion.value}, ${aboutName.value}`));
const aboutAria = computed(() => (props.updateAvailable ? `${aboutBase.value}, ${text.userMenuUpdate}` : aboutBase.value));

const noHoverMedia = typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia("(hover: none)") : null;
const touchOnly = ref(noHoverMedia?.matches ?? false);
function onMediaChange(event: MediaQueryListEvent): void {
  touchOnly.value = event.matches;
}
onMounted(() => noHoverMedia?.addEventListener("change", onMediaChange));
onBeforeUnmount(() => noHoverMedia?.removeEventListener("change", onMediaChange));

const allModes = computed(() => [
  { value: "full" as const, label: text.navModeFull, desc: text.navModeFullDesc, icon: "modeFull" as const },
  { value: "compact" as const, label: text.navModeCompact, desc: text.navModeCompactDesc, icon: "modeCompact" as const },
  { value: "hover" as const, label: text.navModeHover, desc: text.navModeHoverDesc, icon: "modeHover" as const },
  { value: "hidden" as const, label: text.navModeHidden, desc: text.navModeHiddenDesc, icon: "modeHidden" as const },
]);
const current = computed(() => (props.mode === undefined ? undefined : normalizeMode(props.mode)));
/** On touch-only devices, omit Hover unless it is already active so users are not offered a hover-only mode. */
const modes = computed(() =>
  touchOnly.value && current.value !== "hover" ? allModes.value.filter((entry) => entry.value !== "hover") : allModes.value,
);
const activeRadioIndex = computed(() => {
  const idx = modes.value.findIndex((entry) => entry.value === current.value);
  return idx >= 0 ? idx : 0;
});
const modeName = computed(() => text.navModeButton.replace("{n}", allModes.value.find((entry) => entry.value === current.value)?.label ?? ""));
const directToggleLabel = computed(() => (current.value === "full" ? text.navCollapse : text.navExpand));
const sideChoices = computed(() => (["start", "end"] as const).filter((entry) => props.sides?.includes(entry) === true));
/** Read when the chooser opens: in right-to-left the start side is the right one. */
const rtl = ref(false);
function sideLabel(value: ShellSide): string {
  return (value === "start") === rtl.value ? text.navSideRight : text.navSideLeft;
}
const chooserId = `ui-nav-modes-${useId()}`;
const chooserOpen = ref(false);
const chooserButton = ref<HTMLButtonElement | null>(null);
const chooser = ref<HTMLElement | null>(null);

async function toggleChooser(): Promise<void> {
  chooserOpen.value = !chooserOpen.value;
  if (!chooserOpen.value) return;
  rtl.value = chooser.value !== null && getComputedStyle(chooser.value).direction === "rtl";
  await nextTick();
  const target =
    chooser.value?.querySelector<HTMLButtonElement>("[role=radio][aria-checked=true]") ??
    chooser.value?.querySelector<HTMLButtonElement>("[role=radio]");
  target?.focus();
}
function closeChooser(): void {
  chooserOpen.value = false;
  chooserButton.value?.focus();
}
/** Escape is the chooser's only while it is open; otherwise it goes on to the shell (its overlay closes). */
function onEscape(event: KeyboardEvent): void {
  if (!chooserOpen.value) return;
  event.stopPropagation();
  closeChooser();
}
function toggleDirect(): void {
  chooserOpen.value = false;
  emit("update:mode", current.value === "full" ? "compact" : "full");
}
function pick(value: "full" | "compact" | "hover" | "hidden"): void {
  chooserOpen.value = false;
  emit("update:mode", value);
  if (value !== "hidden") void nextTick(() => chooserButton.value?.focus());
}
function pickSide(value: ShellSide): void {
  chooserOpen.value = false;
  emit("update:side", value);
  void nextTick(() => chooserButton.value?.focus());
}
/** Arrows, Home and End move inside the radio group that has the focus. */
function onChooserKey(event: KeyboardEvent): void {
  const group = event.currentTarget as HTMLElement;
  const items = [...group.querySelectorAll<HTMLButtonElement>("[role=radio]")];
  if (items.length === 0) return;
  const index = items.indexOf(document.activeElement as HTMLButtonElement);
  let next = -1;
  if (event.key === "ArrowDown" || event.key === "ArrowRight") next = (index + 1) % items.length;
  else if (event.key === "ArrowUp" || event.key === "ArrowLeft") next = (index - 1 + items.length) % items.length;
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = items.length - 1;
  if (next < 0) return;
  event.preventDefault();
  items[next]?.focus();
}
/** Focus leaving the foot closes the chooser (it is a disclosure, not a modal). */
function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget;
  if (chooserOpen.value && !(next instanceof Node && (chooser.value?.contains(next) === true || chooserButton.value?.contains(next) === true))) chooserOpen.value = false;
}
watch(chooserOpen, (isOpen, _prev, onCleanup) => {
  if (!isOpen || typeof document === "undefined") return;
  const onOutsidePress = (event: Event): void => {
    const target = event.target;
    if (target instanceof Node && (chooser.value?.contains(target) === true || chooserButton.value?.contains(target) === true)) return;
    chooserOpen.value = false;
  };
  document.addEventListener("pointerdown", onOutsidePress, true);
  onCleanup(() => document.removeEventListener("pointerdown", onOutsidePress, true));
});
watch(
  () => props.mode,
  () => {
    chooserOpen.value = false;
  },
);
const toggleName = computed(() => (props.collapsed ? text.navExpand : text.navCollapse));
</script>

<template>
  <div class="ui-nav-footer" :class="{ 'ui-nav-footer--collapsed': collapsed }">
    <button v-if="about" type="button" class="ui-nav-footer__row" data-testid="nav-about" :aria-label="aboutAria" :title="collapsed ? (detail ?? aboutName) : detail" @click="emit('about')">
      <span class="ui-nav-footer__icon"><ShellIcon name="info" /><span v-if="updateAvailable" class="ui-nav-footer__dot" data-testid="nav-update-dot" /></span>
      <span class="ui-nav-footer__label" :class="{ 'ui-sr': collapsed }">{{ shortVersion ?? aboutName }}</span>
    </button>
    <div v-if="mode !== undefined" class="ui-nav-footer__modes" @keydown.esc="onEscape" @focusout="onFocusOut">
      <div class="ui-nav-footer__mode-bar">
        <button
          type="button"
          class="ui-nav-footer__row ui-nav-footer__row--grow"
          data-testid="nav-mode-toggle"
          :aria-expanded="current === 'full'"
          :aria-label="directToggleLabel"
          :title="collapsed ? directToggleLabel : undefined"
          @click="toggleDirect"
        >
          <ShellIcon name="collapse" :class="{ 'ui-nav-footer__flip': current !== 'full' }" />
          <span class="ui-nav-footer__label" :class="{ 'ui-sr': collapsed }">{{ directToggleLabel }}</span>
        </button>
        <button
          ref="chooserButton"
          type="button"
          class="ui-nav-footer__mode-trigger"
          data-testid="nav-mode"
          aria-haspopup="true"
          :aria-expanded="chooserOpen"
          :aria-controls="chooserId"
          :aria-label="modeName"
          :title="modeName"
          @click="toggleChooser"
        >
          <ShellIcon name="chevronUp" class="ui-nav-footer__chevron" :class="{ 'ui-nav-footer__chevron--open': chooserOpen }" />
        </button>
      </div>
      <div v-show="chooserOpen" :id="chooserId" ref="chooser" class="ui-nav-footer__chooser">
        <div class="ui-nav-footer__choices" role="radiogroup" tabindex="-1" :aria-label="text.navModeGroup" data-testid="nav-mode-group" @keydown="onChooserKey">
          <button
            v-for="(entry, index) in modes"
            :key="entry.value"
            type="button"
            role="radio"
            class="ui-nav-footer__choice"
            :class="{ 'ui-nav-footer__choice--active': current === entry.value }"
            :aria-checked="current === entry.value"
            :tabindex="activeRadioIndex === index ? 0 : -1"
            :data-testid="`nav-mode-${entry.value}`"
            @click="pick(entry.value)"
          >
            <ShellIcon :name="entry.icon" class="ui-nav-footer__choice-icon" />
            <span class="ui-nav-footer__choice-text">
              <span class="ui-nav-footer__choice-label">{{ entry.label }}</span>
              <span class="ui-nav-footer__choice-desc">{{ entry.desc }}</span>
            </span>
            <ShellIcon v-if="current === entry.value" name="check" class="ui-nav-footer__choice-check" />
          </button>
        </div>
        <div
          v-if="sideChoices.length > 1"
          class="ui-nav-footer__choices ui-nav-footer__choices--side"
          role="radiogroup"
          tabindex="-1"
          :aria-label="text.navSideGroup"
          data-testid="nav-side-group"
          @keydown="onChooserKey"
        >
          <span class="ui-nav-footer__choices-title" aria-hidden="true">{{ text.navSideGroup }}</span>
          <button
            v-for="entry in sideChoices"
            :key="entry"
            type="button"
            role="radio"
            class="ui-nav-footer__choice"
            :class="{ 'ui-nav-footer__choice--active': side === entry }"
            :aria-checked="side === entry"
            :tabindex="side === entry ? 0 : -1"
            :data-testid="`nav-side-${entry}`"
            @click="pickSide(entry)"
          >
            <span class="ui-nav-footer__choice-text"><span class="ui-nav-footer__choice-label">{{ sideLabel(entry) }}</span></span>
            <ShellIcon v-if="side === entry" name="check" class="ui-nav-footer__choice-check" />
          </button>
        </div>
      </div>
    </div>
    <button
      v-else-if="collapsible"
      type="button"
      class="ui-nav-footer__row"
      data-testid="nav-toggle"
      :aria-expanded="!collapsed"
      :aria-label="toggleName"
      :title="collapsed ? toggleName : undefined"
      @click="emit('toggle')"
    >
      <ShellIcon name="collapse" class="ui-nav-footer__flip" />
      <span class="ui-nav-footer__label" :class="{ 'ui-sr': collapsed }">{{ toggleName }}</span>
    </button>
  </div>
</template>
