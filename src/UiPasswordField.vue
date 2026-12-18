<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useAttrs } from "vue";

import { EYE_ICON, EYE_OFF_ICON } from "./forms/fieldKinds";
import { useShellText } from "./shell/shellText";
import type { UiFieldRule } from "./forms/useFieldRules";
import UiTextField from "./UiTextField.vue";

defineOptions({ inheritAttrs: false });

/**
 * A password field: a lock at the start and a reveal button at the end (practices/form-fields.md). It is masked at
 * first; the button is a real `<button type="button">` named by what it will do ("Show the password" / "Hide the
 * password"), at least 44 px wide, and the value hides again on Enter and when the surrounding form is submitted. Paste
 * is never blocked. `autocomplete` is `current-password` for a sign-in; pass `autocomplete="new-password"` when the user
 * creates or changes one. Same props, attributes and CSS variables as `UiTextField`. Texts come from `uiShellConfigKey`.
 * `rules` and `validateOn` work as on `UiTextField`: inside a `<v-form>` the field registers with it, and `validate()` and
 * `resetValidation()` are exposed.
 */
defineProps<{
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  errors?: string[] | undefined;
  icon?: string | undefined;
  rules?: readonly UiFieldRule<string>[] | undefined;
  validateOn?: string | undefined;
}>();
const model = defineModel<string>({ default: "" });
const attrs = useAttrs();
const text = useShellText();
const shown = ref(false);
const root = ref<InstanceType<typeof UiTextField> | null>(null);
let form: HTMLFormElement | null = null;
const hide = () => {
  shown.value = false;
};
defineExpose({
  validate: (): Promise<string[]> => root.value?.validate() ?? Promise.resolve([]),
  resetValidation: (): Promise<void> => root.value?.resetValidation() ?? Promise.resolve(),
});

onMounted(() => {
  form = (root.value?.$el as HTMLElement | undefined)?.closest("form") ?? null;
  form?.addEventListener("submit", hide);
});
onBeforeUnmount(() => form?.removeEventListener("submit", hide));
</script>

<template>
  <UiTextField
    ref="root"
    v-model="model"
    kind="password"
    :label="label"
    :hint="hint"
    :error="error"
    :errors="errors"
    :icon="icon"
    :rules="rules"
    :validate-on="validateOn"
    v-bind="{ ...attrs, type: shown ? 'text' : 'password' }"
    @keydown.enter="hide"
  >
    <template #end>
      <button type="button" class="ui-field__toggle" :aria-label="shown ? text.hidePassword : text.showPassword" @click="shown = !shown">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="shown ? EYE_OFF_ICON : EYE_ICON" /></svg>
      </button>
    </template>
  </UiTextField>
</template>
