<script setup lang="ts">
import { computed, nextTick, ref, useId } from "vue";

import "./nav/nav.css";
import "./shell/shell.css";
import ShellIcon from "./nav/ShellIcon.vue";
import { normalizeMode } from "./nav/rail";
import type { MenuMode } from "./nav/rail";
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
  }>(),
  { version: undefined, collapsed: false, collapsible: true, about: true, aboutLabel: undefined, updateAvailable: false, mode: undefined },
);
const emit = defineEmits<{ about: []; toggle: []; "update:mode": [value: "full" | "compact" | "hover" | "hidden"] }>();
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
const modes = computed(() => [
  { value: "full" as const, label: text.navModeFull },
  { value: "compact" as const, label: text.navModeCompact },
  { value: "hover" as const, label: text.navModeHover },
  { value: "hidden" as const, label: text.navModeHidden },
]);
const current = computed(() => (props.mode === undefined ? undefined : normalizeMode(props.mode)));
const modeName = computed(() => text.navModeButton.replace("{n}", modes.value.find((entry) => entry.value === current.value)?.label ?? ""));
const chooserId = `ui-nav-modes-${useId()}`;
const chooserOpen = ref(false);
const chooserButton = ref<HTMLButtonElement | null>(null);
const chooser = ref<HTMLElement | null>(null);
async function toggleChooser(): Promise<void> {
  chooserOpen.value = !chooserOpen.value;
  if (!chooserOpen.value) return;
  await nextTick();
  chooser.value?.querySelector<HTMLInputElement>("input:checked")?.focus();
}
function closeChooser(): void {
  chooserOpen.value = false;
  chooserButton.value?.focus();
}
function pick(value: "full" | "compact" | "hover" | "hidden"): void {
  emit("update:mode", value);
}
/** Focus leaving the foot closes the chooser (it is a disclosure, not a modal). */
function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget;
  if (chooserOpen.value && !(next instanceof Node && (chooser.value?.contains(next) === true || chooserButton.value?.contains(next) === true))) chooserOpen.value = false;
}
const toggleName = computed(() => (props.collapsed ? text.navExpand : text.navCollapse));
</script>

<template>
  <div class="ui-nav-footer" :class="{ 'ui-nav-footer--collapsed': collapsed }">
    <button v-if="about" type="button" class="ui-nav-footer__row" data-testid="nav-about" :aria-label="aboutAria" :title="collapsed ? (detail ?? aboutName) : detail" @click="emit('about')">
      <span class="ui-nav-footer__icon"><ShellIcon name="info" /><span v-if="updateAvailable" class="ui-nav-footer__dot" data-testid="nav-update-dot" /></span>
      <span class="ui-nav-footer__label" :class="{ 'ui-sr': collapsed }">{{ shortVersion ?? aboutName }}</span>
    </button>
    <div v-if="mode !== undefined" class="ui-nav-footer__modes" @keydown.esc.stop="chooserOpen && closeChooser()" @focusout="onFocusOut">
      <button
        ref="chooserButton"
        type="button"
        class="ui-nav-footer__row"
        data-testid="nav-mode"
        :aria-expanded="chooserOpen"
        :aria-controls="chooserId"
        :aria-label="modeName"
        :title="collapsed ? modeName : undefined"
        @click="toggleChooser"
      >
        <ShellIcon name="collapse" class="ui-nav-footer__flip" />
        <span class="ui-nav-footer__label" :class="{ 'ui-sr': collapsed }">{{ modeName }}</span>
      </button>
      <div v-show="chooserOpen" :id="chooserId" ref="chooser" class="ui-nav-footer__chooser" role="radiogroup" :aria-label="text.navModeGroup" data-testid="nav-mode-group">
        <label v-for="entry in modes" :key="entry.value" class="ui-nav-footer__choice">
          <input type="radio" :name="chooserId" :value="entry.value" :checked="current === entry.value" :data-testid="`nav-mode-${entry.value}`" @change="pick(entry.value)" />
          <span>{{ entry.label }}</span>
        </label>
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
