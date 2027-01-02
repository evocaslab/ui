<script setup lang="ts">
import { computed, ref, watch } from "vue";

import { useShellText } from "./shell/shellText";
import { useAsyncAction } from "./signIn/useAsyncAction";
import UiNewPasswordField from "./UiNewPasswordField.vue";
import UiPasswordField from "./UiPasswordField.vue";
import UiSettingsCard from "./UiSettingsCard.vue";

/**
 * A change-password form: the current password, then `UiNewPasswordField` (rules and repeat), in one explicit-save
 * `UiSettingsCard`. `change` is the app's call: resolve and the card says "Saved", the fields are cleared and `changed`
 * is emitted; reject and `errorText(error)` is shown as an alert with the fields kept. With no current password, or a
 * new one that breaks the rules or differs from its repeat, `change` is not called and the form says why. The server
 * stays the judge of both passwords. `username`, `minLength`, `requireDigit`, `generate`, `meter` and `commonPasswords`
 * go to the new password field; `title` replaces the card's title. Texts come from `uiShellConfigKey` and `uiPageConfigKey`.
 */
const props = withDefaults(
  defineProps<{
    change: (values: { current: string; password: string }) => Promise<void>;
    errorText: (error: unknown) => string;
    title?: string | undefined;
    username?: string | undefined;
    minLength?: number;
    requireDigit?: boolean;
    generate?: boolean;
    meter?: boolean;
    commonPasswords?: readonly string[];
  }>(),
  { title: undefined, username: undefined, minLength: 12, requireDigit: false, generate: false, meter: false, commonPasswords: () => [] },
);
const emit = defineEmits<{ changed: [] }>();
const text = useShellText();
const current = ref("");
const password = ref("");
const repeat = ref("");
const valid = ref(false);
const saved = ref(false);
const asked = ref<"current" | "rules" | null>(null);
const { busy, error, clear, run } = useAsyncAction((caught) => props.errorText(caught));

const missing = computed(() => (asked.value === "current" && current.value === "" ? text.changePasswordNeedCurrent : undefined));
const problem = computed(() => (asked.value === "rules" ? text.changePasswordRules : error.value));
const status = computed(() => {
  if (busy.value) return "saving";
  if (problem.value !== undefined) return "error";
  return saved.value ? "saved" : "idle";
});

// Typing again makes the last result stale.
watch([current, password, repeat], (values) => {
  asked.value = null;
  if (values.some((value) => value !== "")) {
    saved.value = false;
    clear();
  }
});

function submit(): void {
  if (busy.value) return;
  saved.value = false;
  clear();
  asked.value = current.value === "" ? "current" : valid.value ? null : "rules";
  if (asked.value !== null) return;
  void run(async () => {
    await props.change({ current: current.value, password: password.value });
    current.value = "";
    password.value = "";
    repeat.value = "";
    saved.value = true;
    emit("changed");
  });
}
</script>

<template>
  <UiSettingsCard :title="title ?? text.changePasswordTitle" mode="explicit" :status="status" :error="problem" @save="submit">
    <UiPasswordField id="current-password" v-model="current" :label="text.changePasswordCurrent" :error="missing" name="current-password" autocomplete="current-password" required />
    <UiNewPasswordField
      id="new-password"
      v-model="password"
      v-model:repeat="repeat"
      :label="text.changePasswordNew"
      name="new-password"
      :username="username"
      :min-length="minLength"
      :require-digit="requireDigit"
      :generate="generate"
      :meter="meter"
      :common-passwords="commonPasswords"
      required
      @valid="valid = $event"
    />
  </UiSettingsCard>
</template>
