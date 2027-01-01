<script setup lang="ts">
import { computed, getCurrentInstance, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";

import "./shell/shell.css";
import UiLanguageSwitch from "./UiLanguageSwitch.vue";
import UiThemeSwitch from "./UiThemeSwitch.vue";
import UiUpdatePrompt from "./UiUpdatePrompt.vue";
import UiVersionInfo from "./UiVersionInfo.vue";
import type { LocaleOption } from "./locale/locale";
import { fmt } from "./lists/listText";
import { uiPlural } from "./locale/plural";
import { safeHref } from "./safeHref";
import { useShellText } from "./shell/shellText";
import type { UserAccess, UserMenuGroup, UserMenuLink } from "./shell/userAccess";
import type { VersionDetail } from "./shell/version";
import type { ThemePreference } from "./theme/theme";

/**
 * The account menu of the app bar: an avatar button (the image `avatarUrl`, else the initials of `name`) that opens a
 * panel with the account (`name`, `role`, `email`, the `account` slot for links), the theme (`v-model:theme`, hide it with
 * `:theme-switch="false"`), the language (`v-model:locale`, shown when `locales` is given), the build versions
 * (`page`, `server`, `api`: any given), the update prompt and Sign out (emits `sign-out`; the app signs out). A dot on
 * the avatar and the words "Update available" in the button's name show `updateAvailable`; Reload emits `reload`.
 * The panel is a disclosure (aria-expanded, a labelled dialog region), not an ARIA menu: it holds form controls.
 * Esc and a click outside close it and Esc returns focus to the button. A Help row or a link without `href` gives the
 * button the focus before it runs, so a dialog it opens returns the focus there when it closes. On a phone it spans the width; it never goes
 * off-screen. Style it with `--ui-usermenu-width` (panel width), `--ui-usermenu-avatar` (button size) and
 * `--ui-usermenu-dot` (dot colour). Slots: `account` (above the settings), `footer` (below Sign out).
 * Panel order: identity (avatar, name, role, email), the access summary (`access`: group chips and an "N permissions"
 * disclosure), the `account` slot, divided link groups (`groups`: each non-empty group sits behind a divider and stays
 * inside the disclosure, never an ARIA menu), preferences (theme, language), Help (Keyboard shortcuts, About and version,
 * Report a problem: a row shows only when its event has a handler, `@shortcuts`, `@about`, `@report`; `shortcutsKeys` is the
 * hint next to the first), the build versions, the update prompt and Sign out. `showSignOut="false"` leaves Sign out out (an app with no session). `showName` also shows the name next to the avatar in the bar (a
 * long name is cut with an ellipsis; the button's accessible name is the same). `placement="menu"` is for the foot of the
 * menu (`UiAppShell` `userPlacement="menu"`): the button also shows the name (not when `compact`) and the panel opens
 * upward. Texts come from `uiShellConfigKey`.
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
    groups?: readonly UserMenuGroup[] | undefined;
    placement?: "bar" | "menu";
    compact?: boolean;
    shortcutsKeys?: string | undefined;
    showSignOut?: boolean;
    showName?: boolean;
  }>(),
  { email: undefined, role: undefined, avatarUrl: undefined, locales: undefined, themeSwitch: true, page: undefined, server: undefined, api: undefined, updateAvailable: false, updateVersion: undefined, beforeReload: undefined, signOutLabel: undefined, access: undefined, groups: undefined, placement: "bar", compact: false, shortcutsKeys: undefined, showSignOut: true, showName: false },
);
const theme = defineModel<ThemePreference>("theme", { default: "system" });
const locale = defineModel<string>("locale", { default: "" });
const emit = defineEmits<{ signOut: []; reload: []; shortcuts: []; about: []; report: [] }>();
// A Help row exists only when the app listens for its event.
const listeners = getCurrentInstance()?.vnode.props ?? {};
const helpRows = computed(() =>
  [
    { event: "shortcuts" as const, label: text.userShortcuts, bound: listeners.onShortcuts != null },
    { event: "about" as const, label: text.userAbout, bound: listeners.onAbout != null },
    { event: "report" as const, label: text.userReport, bound: listeners.onReport != null },
  ].filter((row) => row.bound),
);
const text = useShellText();
const permissionsId = `ui-usermenu-permissions-${useId()}`;
const showPermissions = ref(false);
const panelId = `ui-usermenu-${useId()}`;
const open = ref(false);
const root = ref<HTMLElement | null>(null);
const button = ref<HTMLButtonElement | null>(null);

// The name beside the avatar: always in the menu foot (unless compact), in the bar only when asked.
const showLabel = computed(() => (props.placement === "menu" && !props.compact) || (props.placement === "bar" && props.showName));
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
const permissionsLabel = computed(() => {
  const count = props.access?.permissions?.length ?? 0;
  const lang = typeof document === "undefined" ? "en" : document.documentElement.lang || "en";
  const forms = text.userPermissions.split("|").map((form) => form.trim());
  return fmt(uiPlural(count, forms, lang), { n: count });
});
const hasAccess = computed(() => (props.access?.groups?.length ?? 0) > 0 || (props.access?.permissions?.length ?? 0) > 0);
const visibleGroups = computed(() => (props.groups ?? []).filter((group) => group.items.length > 0));
const hasVersions = computed(() => props.page !== undefined || props.server !== undefined || props.api !== undefined);

function close(returnFocus: boolean): void {
  // At once, not after the update: a dialog the caller opens next remembers where the focus was.
  if (returnFocus) button.value?.focus();
  open.value = false;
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
function help(event: "shortcuts" | "about" | "report"): void {
  close(true);
  if (event === "shortcuts") emit("shortcuts");
  else if (event === "about") emit("about");
  else emit("report");
}
function onLink(item: UserMenuLink, event?: MouseEvent): void {
  if (item.href !== undefined && item.onClick !== undefined && !item.external) {
    if (event !== undefined && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)) {
      close(false);
      return;
    }
    event?.preventDefault();
  }
  close(item.href === undefined);
  item.onClick?.();
}
function signOut(): void {
  close(false);
  emit("signOut");
}
onMounted(() => document.addEventListener("pointerdown", onPointer));
onBeforeUnmount(() => document.removeEventListener("pointerdown", onPointer));
</script>

<template>
  <div ref="root" class="ui-usermenu" :class="[`ui-usermenu--${placement}`, { 'ui-usermenu--named': showLabel }]" @keydown="onKey" @focusout="onFocusOut">
    <button
      ref="button"
      type="button"
      class="ui-usermenu__button"
      :aria-expanded="open"
      :aria-controls="panelId"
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
      <span v-if="showLabel" class="ui-usermenu__label" aria-hidden="true">{{ name }}</span>
      <span class="ui-sr">{{ name }}<template v-if="updateAvailable">, {{ text.userMenuUpdate }}</template></span>
    </button>
    <div v-show="open" :id="panelId" class="ui-usermenu__panel" role="group" :aria-label="text.userMenu">
      <div class="ui-usermenu__who">
        <strong class="ui-usermenu__name">{{ name }}</strong>
        <span v-if="role !== undefined" class="ui-usermenu__email" data-testid="usermenu-role">{{ role }}</span>
        <span v-if="email !== undefined" class="ui-usermenu__email">{{ email }}</span>
      </div>
      <div v-if="hasAccess" class="ui-usermenu__section ui-usermenu__access" data-testid="usermenu-access">
        <ul v-if="(access?.groups?.length ?? 0) > 0" class="ui-usermenu__chips" :aria-label="text.userGroups">
          <li v-for="group in access?.groups" :key="group" class="ui-usermenu__chip">{{ group }}</li>
        </ul>
        <template v-if="(access?.permissions?.length ?? 0) > 0">
          <button type="button" class="ui-usermenu__row" :aria-expanded="showPermissions" :aria-controls="permissionsId" @click="showPermissions = !showPermissions">
            {{ permissionsLabel }}
          </button>
          <ul v-show="showPermissions" :id="permissionsId" class="ui-usermenu__permissions">
            <li v-for="permission in access?.permissions" :key="permission">{{ permission }}</li>
          </ul>
        </template>
      </div>
      <div v-if="$slots['account']" class="ui-usermenu__section"><slot name="account" /></div>
      <div
        v-for="(group, groupIndex) in visibleGroups"
        :key="group.id ?? group.label ?? groupIndex"
        class="ui-usermenu__section ui-usermenu__group"
        :role="group.label === undefined ? undefined : 'group'"
        :aria-labelledby="group.label === undefined ? undefined : `${panelId}-g-${groupIndex}`"
        data-testid="usermenu-group"
      >
        <span v-if="group.label !== undefined" :id="`${panelId}-g-${groupIndex}`" class="ui-usermenu__heading">{{ group.label }}</span>
        <ul class="ui-usermenu__links">
          <li v-for="(item, itemIndex) in group.items" :key="item.id ?? item.label ?? itemIndex">
            <a
              v-if="item.href !== undefined"
              class="ui-usermenu__row ui-usermenu__link"
              :href="safeHref(item.href)"
              :target="item.external ? '_blank' : undefined"
              :rel="item.external ? 'noopener noreferrer' : undefined"
              @click="onLink(item, $event)"
            >
              {{ item.label }}<span v-if="item.external" class="ui-sr"> {{ text.opensInNewTab }}</span>
            </a>
            <button v-else type="button" class="ui-usermenu__row ui-usermenu__link" @click="onLink(item)">
              {{ item.label }}
            </button>
          </li>
        </ul>
      </div>
      <div v-if="themeSwitch || (locales?.length ?? 0) > 1" class="ui-usermenu__section ui-usermenu__prefs">
        <UiThemeSwitch v-if="themeSwitch" v-model="theme" />
        <UiLanguageSwitch v-if="locales !== undefined" v-model="locale" :locales="locales" />
      </div>
      <div v-if="helpRows.length > 0" class="ui-usermenu__section ui-usermenu__help" role="group" :aria-label="text.help">
        <button v-for="row in helpRows" :key="row.event" type="button" class="ui-usermenu__row" :data-testid="`usermenu-${row.event}`" @click="help(row.event)">
          {{ row.label }}
          <kbd v-if="row.event === 'shortcuts' && shortcutsKeys !== undefined" class="ui-usermenu__keys">{{ shortcutsKeys }}</kbd>
        </button>
      </div>
      <div v-if="hasVersions" class="ui-usermenu__section"><UiVersionInfo :page="page" :server="server" :api="api" /></div>
      <div v-if="updateAvailable" class="ui-usermenu__section">
        <UiUpdatePrompt :available="updateAvailable" :version="updateVersion" :before-reload="beforeReload" @reload="emit('reload')" />
      </div>
      <div v-if="showSignOut" class="ui-usermenu__section"><button type="button" class="ui-btn ui-usermenu__signout" @click="signOut">{{ signOutLabel ?? text.signOut }}</button></div>
      <div v-if="$slots['footer']" class="ui-usermenu__section"><slot name="footer" /></div>
    </div>
  </div>
</template>
