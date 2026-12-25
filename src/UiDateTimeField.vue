<script setup lang="ts">
import { computed, ref, useAttrs, useId, watch } from "vue";

import type { HourCycle } from "./forms/timeFormat";
import { useFieldRules } from "./forms/useFieldRules";
import type { UiFieldRule } from "./forms/useFieldRules";
import { useShellText } from "./shell/shellText";
import UiDateField from "./UiDateField.vue";
import UiTextField from "./UiTextField.vue";
import UiTimeField from "./UiTimeField.vue";

/**
 * A wall-clock moment: date and time. The model is `YYYY-MM-DDTHH:MM`, `""` until both parts are set.
 * `hourCycle` (default `h23`) is the user's setting: the field is a date input plus a `UiTimeField` that shows 21:05
 * or 9:05 PM and parses typed text. `hourCycle="native"` keeps one browser `<input type="datetime-local">`, whose
 * 24h/AM-PM choice follows the browser locale. The label, hint, `error`/`errors` and theme variables are those of
 * `UiTextField`; `min`, `max`, `step` and `name` go to the native input only; `disabled` and `required` also reach both parts of the
 * split field.
 * `rules` (they get the combined value, `""` until both parts are set) and `validateOn` work as on `UiTextField`; the
 * messages show under the date part. The field always joins a surrounding `<v-form>`; `validate()` and
 * `resetValidation()` are exposed, `reset()` empties both parts. `<v-form disabled>` and `readonly` reach both parts.
 */
const props = withDefaults(
  defineProps<{
    label: string;
    hint?: string | undefined;
    error?: string | undefined;
    errors?: string[] | undefined;
    hourCycle?: HourCycle | "native";
    rules?: readonly UiFieldRule<string>[] | undefined;
    validateOn?: string | undefined;
  }>(),
  { hourCycle: "h23", rules: undefined, validateOn: undefined },
);
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const shell = useShellText();
const model = defineModel<string>({ default: "" });
const ICON = "M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2m0 16H5V10h14zm0-12H5V6h14z";

const day = ref(model.value.slice(0, 10));
const time = ref(model.value.slice(11, 16));
watch(model, (value) => {
  // A half-filled pair reports "" and keeps what was typed; "" over a full pair is a clear from outside.
  if (value === "" && (day.value === "" || time.value === "")) return;
  day.value = value.slice(0, 10);
  time.value = value.slice(11, 16);
});
watch([day, time], () => {
  model.value = day.value !== "" && time.value !== "" ? `${day.value}T${time.value}` : "";
});
const split = computed(() => props.hourCycle !== "native");
// Split mode: the root is a plain div, so `class` and `style` stay there and the flags go to both inputs.
const rootAttrs = computed(() => ({ class: attrs["class"], style: attrs["style"] }));
const flagAttrs = computed(() => {
  const flags: Record<string, unknown> = {};
  for (const key of ["disabled", "required", "readonly"] as const) if (attrs[key] !== undefined && attrs[key] !== false) flags[key] = true;
  return flags;
});

const given = computed(() => (props.errors !== undefined && props.errors.length > 0 ? props.errors : props.error ? [props.error] : []));
const checked = useFieldRules<string>(model, () => props.rules, {
  id: `ui-datetime-${useId()}`,
  external: () => given.value,
  reset: () => {
    day.value = "";
    time.value = "";
    model.value = "";
  },
  validateOn: () => props.validateOn,
});
defineExpose({ validate: checked.validate, resetValidation: checked.resetValidation });
</script>

<template>
  <UiTextField
    v-if="!split"
    v-bind="attrs"
    v-model="model"
    type="datetime-local"
    :label="label"
    :hint="hint"
    :errors="checked.messages.value"
    :invalid="checked.invalid.value"
    :icon="ICON"
    @focusout="checked.onFocusout"
  />
  <div v-else v-bind="rootAttrs" class="ui-datetime" @focusout="checked.onFocusout">
    <UiDateField v-model="day" :label="label" :hint="hint" :errors="checked.messages.value" v-bind="flagAttrs" />
    <UiTimeField v-model="time" :label="shell.dateTimeTimePart.replace('{label}', label)" :hour-cycle="hourCycle" v-bind="flagAttrs" />
  </div>
</template>
