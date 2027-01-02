<script setup lang="ts">
import { computed, ref, useAttrs, useId, watch } from "vue";

import "./shell/shell.css";
import { generatePassword } from "./credentials/generatePassword";
import type { UiFieldProps } from "./forms/fieldProps";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";
import UiPasswordField from "./UiPasswordField.vue";

defineOptions({ inheritAttrs: false });

/**
 * A "choose a password" pair: the new password, its rules as a checklist and a repeat field. Every rule says `met` or
 * `not met` in text (never only a tick or a colour) and the checklist is linked to the field with `aria-describedby`.
 * The mismatch message appears once the repeat field has a value. `valid` is emitted whenever the pair becomes valid or
 * invalid; the server stays the judge of the password. `minLength` defaults to 12; `requireDigit` adds a digit rule; `confirm=false` drops the repeat field. `hint`, `error`,
 * `errors`, `invalid`, `rules`, `validateOn`, `name` and other attributes go to the first field; `validate()` and
 * `resetValidation()` are exposed.
 * `username` (the account's name or e-mail) adds a visually hidden, read-only `autocomplete="username"` input before the
 * password, so a password manager saves the new password for that account.
 * `meter` adds a strength hint (a `progress` plus its level in text, never colour alone); it is a rough guide, not a rule.
 * `generate` (opt in) adds a "Generate a password" button: it fills both fields with a random password
 * (`generatePassword`: CSPRNG, at least `minLength`, never containing `username`), shows it in a labelled box with a
 * "Copy" button until the user edits the field, and announces the result in a polite live region (the password itself is
 * never announced). The rules, meter and `valid` event stay honest because the fields hold the value.
 * `generateKind="passphrase"` makes the button fill a passphrase of EFF words instead (`generatePassword` kind
 * `passphrase`, with a digit when `requireDigit` is set); the default `random` keeps the random characters.
 * Both fields use `autocomplete="new-password"`. Texts come from `uiShellConfigKey`.
 */
const props = withDefaults(defineProps<UiFieldProps<string> & { minLength?: number; requireDigit?: boolean; confirm?: boolean; username?: string | undefined; meter?: boolean; generate?: boolean; generateKind?: "random" | "passphrase"; commonPasswords?: readonly string[] }>(), { minLength: 12, requireDigit: false, confirm: true, username: undefined, meter: false, generate: false, generateKind: "random", commonPasswords: () => [] });
const model = defineModel<string>({ default: "" });
const repeat = defineModel<string>("repeat", { default: "" });
const emit = defineEmits<{ valid: [valid: boolean] }>();
const attrs = useAttrs();
// The default id is unique, so that two of these on a page keep their own labels; the name stays fixed for password managers.
const ownId = `new-password-${useId()}`;
const fieldId = computed(() => (typeof attrs.id === "string" ? attrs.id : ownId));
const fieldName = computed(() => (typeof attrs.name === "string" ? attrs.name : "new-password"));
const repeatId = computed(() => `${fieldId.value}-repeat`);
const repeatName = computed(() => `${fieldName.value}-repeat`);
const restAttrs = computed(() => {
  const { id: _id, name: _name, ...rest } = attrs;
  return rest;
});
const text = useShellText();
const rulesId = `ui-newpw-${useId()}`;
/** The caller's own description stays beside the checklist. */
const describedBy = computed(() => [rulesId, attrs["aria-describedby"]].filter((id) => typeof id === "string" && id !== "").join(" "));
const field = ref<InstanceType<typeof UiPasswordField> | null>(null);
defineExpose({
  validate: (): Promise<string[]> => field.value?.validate() ?? Promise.resolve([]),
  resetValidation: (): Promise<void> => field.value?.resetValidation() ?? Promise.resolve(),
});
const required = computed(() => attrs.required !== undefined && attrs.required !== false && attrs.required !== null);

const checklist = computed(() => [
  { key: "length", label: fmt(text.passwordRuleLength, { n: props.minLength }), met: model.value.length >= props.minLength },
  ...(props.requireDigit ? [{ key: "digit", label: text.passwordRuleDigit, met: /\d/u.test(model.value) }] : []),
]);
// A password on the app's common list, or containing the account name, is "very weak" whatever its length.
const weak = computed(() => {
  const value = model.value.toLowerCase();
  if (value === "") return false;
  const name = (props.username ?? "").trim().toLowerCase();
  return (name.length >= 3 && value.includes(name)) || props.commonPasswords.some((common) => common.toLowerCase() === value);
});
// A rough hint, 0 to 4: length steps plus mixed case and non-letters. The server stays the judge.
const strength = computed(() => {
  const value = model.value;
  if (value === "" || weak.value) return 0;
  let score = 0;
  if (value.length >= props.minLength) score += 1;
  if (value.length >= props.minLength + 4) score += 1;
  if (/[a-z]/u.test(value) && /[A-Z]/u.test(value)) score += 1;
  if (/\d/u.test(value) && /[^\da-z]/iu.test(value)) score += 1;
  return score;
});
const strengthLabel = computed(() => text.passwordStrengthLevels[strength.value] ?? "");
const mismatch = computed(() => props.confirm && repeat.value !== "" && repeat.value !== model.value);
const valid = computed(() => checklist.value.every((rule) => rule.met) && (!props.confirm || model.value === repeat.value));
const generated = ref("");
const announcement = ref("");
function makePassword(): void {
  const password =
    props.generateKind === "passphrase"
      ? generatePassword({ kind: "passphrase", minLength: props.minLength, requireDigit: props.requireDigit, username: props.username })
      : generatePassword({ minLength: props.minLength, username: props.username });
  generated.value = password;
  model.value = password;
  if (props.confirm) repeat.value = password;
  announcement.value = text.passwordGenerated;
}
async function copyPassword(): Promise<void> {
  try {
    await navigator.clipboard.writeText(generated.value);
    announcement.value = text.passwordCopied;
  } catch {
    // No clipboard permission: the password stays visible in the box to copy by hand.
  }
}
// Editing the field hides the generated copy (it no longer matches).
watch(model, (value) => {
  if (value !== generated.value) generated.value = "";
});
// Emitted on change only, so a parent can bind it without a loop.
watch(valid, (value) => emit("valid", value), { flush: "sync" });
</script>

<template>
  <div class="ui-newpw">
    <input v-if="username !== undefined" :id="`${fieldId}-username`" class="ui-sr" type="text" name="username" autocomplete="username" :value="username" readonly tabindex="-1" aria-hidden="true" />
    <UiPasswordField :id="fieldId" ref="field" v-model="model" :name="fieldName" :label="label" :hint="hint" :error="error" :errors="errors" :invalid="invalid" :rules="rules" :validate-on="validateOn" autocomplete="new-password" v-bind="restAttrs" :aria-describedby="describedBy" />
    <div v-if="generate" class="ui-newpw__generate">
      <button type="button" class="ui-btn" @click="makePassword">{{ text.passwordGenerate }}</button>
      <template v-if="generated !== ''">
        <code class="ui-newpw__generated" :aria-label="text.passwordGeneratedLabel" translate="no">{{ generated }}</code>
        <button type="button" class="ui-btn" @click="copyPassword">{{ text.passwordCopy }}</button>
      </template>
      <span class="ui-sr" role="status" aria-live="polite">{{ announcement }}</span>
    </div>
    <div :id="rulesId" class="ui-newpw__rules">
      <span class="ui-newpw__title">{{ text.passwordRules }}</span>
      <ul>
        <li v-for="rule in checklist" :key="rule.key">{{ rule.label }}: {{ rule.met ? text.passwordRuleMet : text.passwordRuleNotMet }}</li>
      </ul>
    </div>
    <div v-if="meter" class="ui-newpw__meter" :data-level="strength">
      <span>{{ text.passwordStrength }}: {{ strengthLabel }}<template v-if="weak"> ({{ text.passwordWeakNote }})</template></span>
      <progress max="4" :value="strength" :aria-label="text.passwordStrength" :aria-valuetext="strengthLabel"></progress>
    </div>
    <UiPasswordField v-if="confirm" :id="repeatId" v-model="repeat" :name="repeatName" :label="text.passwordRepeat" autocomplete="new-password" :required="required" :error="mismatch ? text.passwordMismatch : undefined" />
  </div>
</template>
