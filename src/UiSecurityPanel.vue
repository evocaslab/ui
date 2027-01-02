<script setup lang="ts">
import { held, useFocusWhenRemoved } from "./shell/keepFocus";
import { computed, ref, useId, watch, useTemplateRef } from "vue";

import "./shell/shell.css";
import "./security.css";
import { formatCredentialDate } from "./credentials/credentials";
import type { PasskeyStatus, UiCredential, UiMethod, UiSession } from "./credentials/credentials";
import { fmt } from "./lists/listText";
import { useUiIcons } from "./icons";
import { useShellText } from "./shell/shellText";
import UiCredentialList from "./UiCredentialList.vue";
import UiPasskeyEnrolButton from "./UiPasskeyEnrolButton.vue";
import UiRecoveryCodes from "./UiRecoveryCodes.vue";
import UiSecondFactorBanner from "./UiSecondFactorBanner.vue";
import UiSettingsCard from "./UiSettingsCard.vue";

/**
 * The account-security section of a settings page, laid out as three `UiSettingsCard`s in this order: sign-in factors
 * (`UiCredentialList`), signed-in devices (a sessions list) and recovery codes (`UiRecoveryCodes`); the
 * second-factor banner shows above them when `deadline` or `must-enrol` is set. It takes data as props and never
 * fetches: `credentials`, `methods` and `other-methods` go to the factor list (same rules as `UiCredentialList`),
 * `sessions` to the devices list, `recovery-codes` to the codes (shown once; leave it empty when none are on screen).
 * Each card heading carries the kit's icon (`security`, `devices`, `key`; `uiIconsKey` swaps or hides one).
 * A section without data shows a sentence, not a blank card. Events: `rename`, `remove`, `remove-method`,
 * `setup-method` (from the factor list), `revoke-session` (id), `generate-codes`, `copied`, `downloaded` and `enrol`
 * (the banner's button). `renamable` (default `true`) goes to the factor list and hides Rename when `false`;
 * `recovery-codes-left` (a number) shows "Unused recovery codes: N" in the recovery card without the codes themselves
 * (leave it out to show nothing); `revoke-others` is emitted by a "Sign out all other devices" button under the sessions
 * list, which appears when at least one session is not the current one.
 * `show-factors`, `show-sessions` and `show-recovery` (default `true`) set to `false` leave that card out (an app with
 * the second factor off, without a sessions API, or before the first factor). Slots `factors`, `sessions` and
 * `recovery` replace a section's content (the card and its title stay); `before` (under the banner and the alert) and
 * `after` hold the app's own blocks around the cards, such as a proof form, the password change or security activity.
 * `confirm-codes-saved` adds "I saved the codes" under fresh codes: it emits `codes-saved`, the app then empties
 * `recovery-codes`, and focus moves to "Generate new codes".
 * `add-passkey` puts `UiPasskeyEnrolButton` (the name field and "Add a passkey") under the factor list and emits
 * `enrol-passkey` with the name; `rp-id` and `passkey-status` go to it. `can-generate-codes` set to `false` disables
 * "Generate new codes" and says why (an account with no sign-in factor). `sessions-error` (the reason the devices could
 * not be loaded) shows in an alert with a "Try again" button that emits `retry-sessions`.
 * `busy` disables the buttons; `error` shows in an alert under the banner. Texts come from `uiShellConfigKey` (`sec*`).
 */
const props = withDefaults(
  defineProps<{
    credentials?: readonly UiCredential[];
    methods?: readonly UiMethod[];
    otherMethods?: number;
    renamable?: boolean;
    showFactors?: boolean;
    showSessions?: boolean;
    showRecovery?: boolean;
    sessions?: readonly UiSession[];
    recoveryCodes?: readonly string[];
    confirmCodesSaved?: boolean;
    recoveryCodesLeft?: number | undefined;
    deadline?: Date | string | null | undefined;
    addPasskey?: boolean;
    rpId?: string;
    passkeyStatus?: PasskeyStatus | null | undefined;
    canGenerateCodes?: boolean;
    sessionsError?: string | undefined;
    mustEnrol?: boolean;
    busy?: boolean;
    error?: string | undefined;
    locale?: string | undefined;
  }>(),
  { credentials: () => [], methods: () => [], otherMethods: 0, renamable: true, showFactors: true, showSessions: true, showRecovery: true, sessions: () => [], recoveryCodes: () => [], confirmCodesSaved: false,recoveryCodesLeft: undefined, deadline: null, addPasskey: false, rpId: "", passkeyStatus: null, canGenerateCodes: true, sessionsError: undefined, mustEnrol: false, busy: false, error: undefined, locale: undefined },
);
const emit = defineEmits<{
  rename: [id: string, label: string];
  remove: [id: string];
  removeMethod: [id: string];
  setupMethod: [id: string];
  revokeSession: [id: string];
  revokeOthers: [];
  generateCodes: [];
  codesSaved: [];
  enrolPasskey: [name: string];
  retrySessions: [];
  copied: [];
  downloaded: [];
  enrol: [];
}>();
const text = useShellText();
const icon = useUiIcons();
const uid = useId();
const locale = computed(() => props.locale ?? (document.documentElement.lang || undefined));
const hasOthers = computed(() => props.sessions.some((session) => session.current !== true));
const hasFactors = computed(() => props.credentials.length > 0 || props.methods.length > 0);

// The button that puts the codes away is removed with them, so focus has to go somewhere in the same card.
const saved = ref(false);
const generate = ref<HTMLButtonElement | null>(null);
const recoveryActions = ref<HTMLElement | null>(null);
function putAway(): void {
  saved.value = true;
  emit("codesSaved");
}
watch(
  () => props.recoveryCodes.length,
  (length) => {
    if (!saved.value || length > 0) return;
    saved.value = false;
    const target = generate.value?.disabled === false ? generate.value : recoveryActions.value;
    target?.focus();
  },
  { flush: "post" },
);

// A revoked session's row, "Retry" and "Revoke others" go away once the app has done the work.
const panel = useTemplateRef<HTMLElement>("panel");
useFocusWhenRemoved(() => [props.sessions.length, props.sessionsError], () => panel.value);
function active(session: UiSession): string {
  if (session.lastActive === null || session.lastActive === undefined) return "";
  return fmt(text.secSessionActive, { n: formatCredentialDate(session.lastActive, locale.value) });
}
</script>

<template>
  <section ref="panel" class="ui-sec" :aria-label="text.secPanel" :aria-busy="busy">
    <UiSecondFactorBanner :deadline="deadline" :must-enrol="mustEnrol" :locale="locale" @enrol="emit('enrol')" />
    <p v-if="error !== undefined" class="ui-sec__error" role="alert">{{ error }}</p>

    <slot name="before" />

    <UiSettingsCard v-if="showFactors" :icon="icon('security')" :title="text.secFactorsTitle" :description="text.secFactorsNote" data-testid="sec-factors">
      <slot name="factors">
        <UiCredentialList
          v-if="hasFactors"
          :credentials="credentials"
          :methods="methods"
          :other-methods="otherMethods"
          :renamable="renamable"
          :busy="busy"
          :locale="locale"
          @rename="(id, label) => emit('rename', id, label)"
          @remove="(id) => emit('remove', id)"
          @remove-method="(id) => emit('removeMethod', id)"
          @setup-method="(id) => emit('setupMethod', id)"
        />
        <p v-else class="ui-sec__empty" data-testid="sec-factors-empty">{{ text.secFactorsEmpty }}</p>
        <UiPasskeyEnrolButton v-if="addPasskey" :rp-id="rpId" :busy="busy" :status="passkeyStatus" @enrol="(name) => emit('enrolPasskey', name)" />
      </slot>
    </UiSettingsCard>

    <UiSettingsCard v-if="showSessions" :icon="icon('devices')" :title="text.secSessionsTitle" :description="text.secSessionsNote" data-testid="sec-sessions">
      <slot name="sessions">
        <div v-if="sessionsError !== undefined" class="ui-sec__failed" data-testid="sec-sessions-failed">
          <p class="ui-sec__error" role="alert">{{ sessionsError }}</p>
          <div class="ui-sec__actions">
            <button type="button" class="ui-btn" v-bind="held(busy)" data-testid="sessions-retry" @click="emit('retrySessions')">{{ text.retry }}</button>
          </div>
        </div>
        <ul v-if="sessions.length > 0" class="ui-sec__sessions" :aria-label="text.secSessionsTitle">
          <li v-for="session in sessions" :key="session.id" class="ui-sec__session" data-testid="session-row">
            <div class="ui-sec__main">
              <strong class="ui-sec__name">{{ session.label }}</strong>
              <span v-if="session.detail !== undefined" class="ui-sec__when">{{ session.detail }}</span>
              <span v-if="active(session) !== ''" class="ui-sec__when">{{ active(session) }}</span>
            </div>
            <span v-if="session.current === true" class="ui-sec__current">{{ text.secSessionCurrent }}</span>
            <button v-else type="button" class="ui-btn" v-bind="held(busy)" :aria-label="fmt(text.secSessionRevokeFor, { n: session.label })" @click="emit('revokeSession', session.id)">
              {{ text.secSessionRevoke }}
            </button>
          </li>
        </ul>
        <p v-else-if="sessionsError === undefined" class="ui-sec__empty" data-testid="sec-sessions-empty">{{ text.secSessionsEmpty }}</p>
        <div v-if="hasOthers" class="ui-sec__actions">
          <button type="button" class="ui-btn" v-bind="held(busy)" data-testid="sessions-revoke-others" @click="emit('revokeOthers')">{{ text.secSessionsRevokeOthers }}</button>
        </div>
      </slot>
    </UiSettingsCard>

    <UiSettingsCard v-if="showRecovery" :icon="icon('key')" :title="text.secRecoveryTitle" :description="text.secRecoveryNote" data-testid="sec-recovery">
      <slot name="recovery">
        <template v-if="recoveryCodes.length > 0">
          <UiRecoveryCodes :codes="recoveryCodes" @copied="emit('copied')" @downloaded="emit('downloaded')" />
          <div v-if="confirmCodesSaved" class="ui-sec__actions">
            <button type="button" class="ui-btn" v-bind="held(busy)" data-testid="sec-codes-saved" @click="putAway">{{ text.secRecoverySaved }}</button>
          </div>
        </template>
        <p v-else-if="(recoveryCodesLeft ?? 0) === 0" class="ui-sec__empty" data-testid="sec-recovery-empty">{{ text.secRecoveryEmpty }}</p>
        <p v-if="recoveryCodesLeft !== undefined" class="ui-sec__when" data-testid="sec-recovery-left">{{ fmt(text.secRecoveryLeft, { n: String(recoveryCodesLeft) }) }}</p>
        <div ref="recoveryActions" class="ui-sec__actions" tabindex="-1">
          <button ref="generate" type="button" class="ui-btn" v-bind="held(busy || !canGenerateCodes)" :aria-describedby="canGenerateCodes ? undefined : `${uid}-codes-why`" data-testid="sec-generate" @click="emit('generateCodes')">{{ text.secRecoveryGenerate }}</button>
        </div>
        <p v-if="!canGenerateCodes" :id="`${uid}-codes-why`" class="ui-sec__when" data-testid="sec-recovery-why">{{ text.secRecoveryNeedsFactor }}</p>
      </slot>
    </UiSettingsCard>

    <slot name="after" />
  </section>
</template>
