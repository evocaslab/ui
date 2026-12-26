<script setup lang="ts">
import { computed, ref, useAttrs, useId, watch } from "vue";

import { formatTime, parseTime, type HourCycle } from "./forms/timeFormat";
import { useFieldRules } from "./forms/useFieldRules";
import { useShellText } from "./shell/shellText";
import type { UiFieldRule } from "./forms/useFieldRules";
import UiTextField from "./UiTextField.vue";

/**
 * A time of day. The model is the canonical `HH:mm` (24h), `""` when empty, whatever the field shows.
 * `hourCycle` (default `h23`) is the user's setting: `h23` shows 21:05, `h12` shows 9:05 PM. The field is a text input
 * that parses what the user types (`930`, `9:30 pm`, `21`) on change and shows it back in the chosen cycle; text that
 * is not a time marks the field invalid (`invalidText`) and leaves the model unchanged. `hourCycle="native"` keeps the
 * browser's `<input type="time">`, whose 24h/AM-PM choice follows the browser locale and cannot be forced.
 * The label, hint, `error`/`errors` and theme variables are those of `UiTextField`; `name`, `required` and `disabled`
 * go to the input.
 * `rules` (they get the canonical `HH:mm`) and `validateOn` work as on `UiTextField`. The field always joins a surrounding
 * `<v-form>`, because typed text that is not a time must fail it; `validate()` and `resetValidation()` are exposed.
 * `<v-form disabled>` and `readonly` apply to the input.
 */
const props = withDefaults(
  defineProps<{
    label: string;
    hint?: string | undefined;
    error?: string | undefined;
    errors?: string[] | undefined;
    hourCycle?: HourCycle | "native";
    /** Shown when the typed text is not a time; default: the shell text `timeInvalid`. */
    invalidText?: string | undefined;
    rules?: readonly UiFieldRule<string>[] | undefined;
    validateOn?: string | undefined;
  }>(),
  { hourCycle: "h23", invalidText: undefined, rules: undefined, validateOn: undefined },
);
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const shell = useShellText();
const model = defineModel<string>({ default: "" });
const ICON = "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16m.5-13H11v6l5.2 3.1.8-1.2-4.5-2.7z";

const native = computed(() => props.hourCycle === "native");
const cycle = computed<HourCycle>(() => (props.hourCycle === "h12" ? "h12" : "h23"));
const shown = (): string => (model.value === "" ? "" : formatTime(model.value, { hourCycle: cycle.value }));
const text = ref(shown());
const bad = ref(false);
watch([model, cycle], () => {
  text.value = shown();
  bad.value = false;
});

function commit(): void {
  if (text.value.trim() === "") {
    model.value = "";
    bad.value = false;
    return;
  }
  const parsed = parseTime(text.value);
  bad.value = parsed === null;
  if (parsed === null) return;
  model.value = parsed;
  text.value = formatTime(parsed, { hourCycle: cycle.value });
}
const given = computed(() => (props.errors !== undefined && props.errors.length > 0 ? props.errors : props.error ? [props.error] : []));
const problem = computed(() => (bad.value && given.value.length === 0 ? [props.invalidText ?? shell.timeInvalid] : given.value));
const generated = `ui-time-${useId()}`;
const id = typeof attrs.id === "string" ? attrs.id : generated;
// Rules get the canonical value; typed text that is not a time is an outside message, so the form fails on it too.
const checked = useFieldRules<string>(model, () => props.rules, {
  id,
  external: () => problem.value,
  blocking: () => (bad.value ? [props.invalidText ?? shell.timeInvalid] : []),
  reset: () => {
    model.value = "";
    text.value = "";
    bad.value = false;
  },
  validateOn: () => props.validateOn,
});
defineExpose({ validate: checked.validate, resetValidation: checked.resetValidation });
const fieldAttrs = computed(() => ({ ...attrs, id }));
</script>

<template>
  <UiTextField
    v-if="native"
    v-bind="fieldAttrs"
    v-model="model"
    type="time"
    :label="label"
    :hint="hint"
    :errors="checked.messages.value"
    :invalid="checked.invalid.value"
    :icon="ICON"
    @focusout="checked.onFocusout"
  />
  <UiTextField
    v-else
    v-bind="fieldAttrs"
    v-model="text"
    type="text"
    inputmode="numeric"
    autocomplete="off"
    :placeholder="cycle === 'h12' ? 'h:mm AM' : 'HH:mm'"
    :label="label"
    :hint="hint"
    :errors="checked.messages.value"
    :invalid="checked.invalid.value"
    :icon="ICON"
    @change="commit"
    @keydown.enter="commit"
    @focusout="checked.onFocusout"
  />
</template>
