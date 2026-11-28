<script setup lang="ts">
import { computed } from "vue";

import "./nav/nav.css";
import "./shell/shell.css";
import ShellIcon from "./nav/ShellIcon.vue";
import { useShellText } from "./shell/shellText";
import type { VersionDetail } from "./shell/version";

/**
 * The foot of the menu: two quiet rows that line up with the entries of `UiNav` (same height, same icon column).
 * Row one is the About button: an info icon and the version as one short line ("v0.1.0", truncated with an ellipsis
 * when the rail is narrow); the build and the date are in its tooltip and in the About dialog, never wrapped into the
 * menu. It emits `about`; open `UiAboutDialog` from it. Row two is the collapse control (a menu-open icon and
 * "Collapse the menu") that emits `toggle`; hide it with `:collapsible="false"` when the top bar owns the toggle.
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
  }>(),
  { version: undefined, collapsed: false, collapsible: true, about: true, aboutLabel: undefined, updateAvailable: false },
);
const emit = defineEmits<{ about: []; toggle: [] }>();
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
const toggleName = computed(() => (props.collapsed ? text.navExpand : text.navCollapse));
</script>

<template>
  <div class="ui-nav-footer" :class="{ 'ui-nav-footer--collapsed': collapsed }">
    <button v-if="about" type="button" class="ui-nav-footer__row" data-testid="nav-about" :aria-label="aboutAria" :title="collapsed ? (detail ?? aboutName) : detail" @click="emit('about')">
      <span class="ui-nav-footer__icon"><ShellIcon name="info" /><span v-if="updateAvailable" class="ui-nav-footer__dot" data-testid="nav-update-dot" /></span>
      <span class="ui-nav-footer__label" :class="{ 'ui-sr': collapsed }">{{ shortVersion ?? aboutName }}</span>
    </button>
    <button
      v-if="collapsible"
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
