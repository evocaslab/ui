<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";

import "./shell/shell.css";
import UiLanguageSwitch from "./UiLanguageSwitch.vue";
import UiThemeSwitch from "./UiThemeSwitch.vue";
import UiUpdatePrompt from "./UiUpdatePrompt.vue";
import UiVersionInfo from "./UiVersionInfo.vue";
import type { LocaleOption } from "./locale/locale";
import { useShellText } from "./shell/shellText";
import type { VersionDetail } from "./shell/version";
import type { ThemePreference } from "./theme/theme";
import { fmt } from "./lists/listText";
import type { UserAccess } from "./shell/userAccess";

/**
 * The account menu of the app bar: an avatar button (the image `avatarUrl`, else the initials of `name`) that opens a
 * panel with the account (`name`, `role`, `email`, the `account` slot for links), the theme (`v-model:theme`, hide it with
 * `:theme-switch="false"`), the language (`v-model:locale`, shown when `locales` is given), the build versions
 * (`page`, `server`, `api`: any given), the update prompt and Sign out (emits `sign-out`; the app signs out). A dot on
 * the avatar and the words "Update available" in the button's name show `updateAvailable`; Reload emits `reload`.
 * The panel is a disclosure (aria-expanded, a labelled dialog region), not an ARIA menu: it holds form controls.
 * Esc and a click outside close it and Esc returns focus to the button. On a phone it spans the width; it never goes
 * off-screen. Style it with `--ui-usermenu-width` (panel width), `--ui-usermenu-avatar` (button size) and
 * `--ui-usermenu-dot` (dot colour). Slots: `account` (above the settings), `footer` (below Sign out).
 * Sections, in order: identity (avatar button, name, role, email), access summary (`access`: `groups` as chips and a
 * "N permissions" button that discloses the `permissions` list), the `account` slot, preferences (theme, language),
 * Help (rows for `shortcuts`, `about` and `report`, each shown when its boolean prop is set and emitting the event of the
 * same name; the build versions sit under them), the update prompt, then Sign out after a separator.
 * `placement="menu"` is for the menu foot of `UiAppShell` (`userPlacement="menu"`, desktop only): the button is a full
 * row with the name beside the avatar (`compact`: avatar only, for the icon rail) and the panel opens upward.
 * Texts come from `uiShellConfigKey`.
 */
const props = withDefaults(
  defineProps<{
    name: string;
    email?: string | undefined;
    role?: string | undefined;
    avatarUrl?: string | undefined;
    locales?: readonly LocaleOption[] | undefined;
    themeSwitch?: boolean;
    page?: VersionDetail | undefined;
    server?: VersionDetail | undefined;
    api?: VersionDetail | undefined;
    updateAvailable?: boolean;
    updateVersion?: string | undefined;
    beforeReload?: (() => void | Promise<void>) | undefined;
    signOutLabel?: string | undefined;
    access?: UserAccess | undefined;
    placement?: "bar" | "menu";
    compact?: boolean;
    shortcuts?: boolean;
    about?: boolean;
    report?: boolean;
  }>(),
  { email: undefined, role: undefined, avatarUrl: undefined, locales: undefined, themeSwitch: true, page: undefined, server: undefined, api: undefined, updateAvailable: false, updateVersion: undefined, beforeReload: undefined, signOutLabel: undefined, access: undefined, placement: "bar", compact: false, shortcuts: false, about: false, report: false },
);
const theme = defineModel<ThemePreference>("theme", { default: "system" });
const locale = defineModel<string>("locale", { default: "" });
const emit = defineEmits<{ signOut: []; reload: []; shortcuts: []; about: []; report: [] }>();
const text = useShellText();
const panelId = `ui-usermenu-${useId()}`;
const open = ref(false);
const root = ref<HTMLElement | null>(null);
const button = ref<HTMLButtonElement | null>(null);

const initials = computed(
  () =>
    props.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word.charAt(0).toUpperCase())
      .join("") || "?",
);
// An image that fails to load (a moved file, an expired link) falls back to the initials, as UiAvatar does.
const avatarBroken = ref(false);
watch(
  () => props.avatarUrl,
  () => {
    avatarBroken.value = false;
  },
);
const permissionsOpen = ref(false);
const permissionsId = `ui-usermenu-perms-${useId()}`;
const groups = computed(() => props.access?.groups ?? []);
const permissions = computed(() => props.access?.permissions ?? []);
const hasAccess = computed(() => groups.value.length > 0 || permissions.value.length > 0);
const hasHelp = computed(() => props.shortcuts || props.about || props.report);
/** A Help row closes the panel (its action opens a dialog) and emits. */
function help(kind: "shortcuts" | "about" | "report"): void {
  close(false);
  if (kind === "shortcuts") emit("shortcuts");
  else if (kind === "about") emit("about");
  else emit("report");
}
const hasVersions = computed(() => props.page !== undefined || props.server !== undefined || props.api !== undefined);

function close(returnFocus: boolean): void {
  open.value = false;
  if (returnFocus) void nextTick(() => button.value?.focus());
}
function onKey(event: KeyboardEvent): void {
  if (event.key === "Escape" && open.value) {
    event.stopPropagation();
    close(true);
  }
}
function onPointer(event: Event): void {
  if (open.value && event.target instanceof Node && root.value?.contains(event.target) === false) close(false);
}
function onFocusOut(event: FocusEvent): void {
  if (open.value && event.relatedTarget instanceof Node && root.value?.contains(event.relatedTarget) === false) close(false);
}
function signOut(): void {
  close(false);
  emit("signOut");
}
onMounted(() => document.addEventListener("pointerdown", onPointer));
onBeforeUnmount(() => document.removeEventListener("pointerdown", onPointer));
</script>

<template>
  <div ref="root" class="ui-usermenu" :class="{ 'ui-usermenu--menu': placement === 'menu' }" @keydown="onKey" @focusout="onFocusOut">
    <button
      ref="button"
      type="button"
      class="ui-usermenu__button"
      :aria-expanded="open"
      :aria-controls="panelId"
      aria-haspopup="dialog"
      @click="open = !open"
    >
      <img
        v-if="avatarUrl !== undefined && !avatarBroken"
        class="ui-usermenu__avatar"
        referrerpolicy="no-referrer"
        :src="avatarUrl"
        alt=""
        @error="avatarBroken = true"
      />
      <span v-else class="ui-usermenu__avatar ui-usermenu__initials" aria-hidden="true">{{ initials }}</span>
      <span v-if="updateAvailable" class="ui-usermenu__dot" aria-hidden="true" />
      <span v-if="placement === 'menu' && !compact" class="ui-usermenu__label" aria-hidden="true">{{ name }}</span>
      <span class="ui-sr">{{ name }}<template v-if="updateAvailable">, {{ text.userMenuUpdate }}</template></span>
    </button>
    <div v-show="open" :id="panelId" class="ui-usermenu__panel" role="group" :aria-label="text.userMenu">
      <div class="ui-usermenu__who">
        <strong class="ui-usermenu__name">{{ name }}</strong>
        <span v-if="role !== undefined" class="ui-usermenu__email" data-testid="usermenu-role">{{ role }}</span>
        <span v-if="email !== undefined" class="ui-usermenu__email">{{ email }}</span>
      </div>
      <div v-if="hasAccess" class="ui-usermenu__section" data-testid="usermenu-access">
        <p class="ui-usermenu__heading">{{ text.userAccess }}</p>
        <ul v-if="groups.length > 0" class="ui-usermenu__chips" :aria-label="text.userGroups">
          <li v-for="group in groups" :key="group" class="ui-usermenu__chip">{{ group }}</li>
        </ul>
        <template v-if="permissions.length > 0">
          <button type="button" class="ui-usermenu__toggle" data-testid="usermenu-permissions" :aria-expanded="permissionsOpen" :aria-controls="permissionsId" @click="permissionsOpen = !permissionsOpen">
            {{ fmt(text.userPermissions, { n: permissions.length }) }}
          </button>
          <ul v-show="permissionsOpen" :id="permissionsId" class="ui-usermenu__perms">
            <li v-for="permission in permissions" :key="permission">{{ permission }}</li>
          </ul>
        </template>
      </div>
      <div v-if="$slots['account']" class="ui-usermenu__section"><slot name="account" /></div>
      <div v-if="themeSwitch || locales !== undefined" class="ui-usermenu__section ui-usermenu__prefs">
        <UiThemeSwitch v-if="themeSwitch" v-model="theme" />
        <UiLanguageSwitch v-if="locales !== undefined" v-model="locale" :locales="locales" />
      </div>
      <div v-if="hasHelp || hasVersions" class="ui-usermenu__section" data-testid="usermenu-help">
        <template v-if="hasHelp">
          <p class="ui-usermenu__heading">{{ text.userHelp }}</p>
          <button v-if="shortcuts" type="button" class="ui-usermenu__help" data-testid="usermenu-shortcuts" @click="help('shortcuts')">{{ text.userShortcuts }}</button>
          <button v-if="about" type="button" class="ui-usermenu__help" data-testid="usermenu-about" @click="help('about')">{{ text.userAbout }}</button>
          <button v-if="report" type="button" class="ui-usermenu__help" data-testid="usermenu-report" @click="help('report')">{{ text.userReport }}</button>
        </template>
        <UiVersionInfo v-if="hasVersions" :page="page" :server="server" :api="api" />
      </div>
      <div v-if="updateAvailable" class="ui-usermenu__section">
        <UiUpdatePrompt :available="updateAvailable" :version="updateVersion" :before-reload="beforeReload" @reload="emit('reload')" />
      </div>
      <div class="ui-usermenu__section"><button type="button" class="ui-btn ui-usermenu__signout" @click="signOut">{{ signOutLabel ?? text.signOut }}</button></div>
      <div v-if="$slots['footer']" class="ui-usermenu__section"><slot name="footer" /></div>
    </div>
  </div>
</template>
