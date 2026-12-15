<script setup lang="ts">
import { computed, onMounted, ref, useAttrs, useId, useTemplateRef, watch } from "vue";

import { formatNumber, parseNumber, stepNumber } from "./forms/number";
import "./forms/number.css";
import { useFieldRules } from "./forms/useFieldRules";
import type { UiFieldRule } from "./forms/useFieldRules";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";
import UiTextField from "./UiTextField.vue";

defineOptions({ inheritAttrs: false });

/**
 * A labelled plain number (a count, a weight, a rate): type it with a comma or a dot, or step it with the − and +
 * buttons or the keys (Up and Down by `step`, PageUp and PageDown by ten steps, Home and End to `min` and `max`). The
 * model is a `number`, `null` when the field is empty. `decimals` is the most decimal places it takes (`0` for whole
 * numbers; default: any). Text that is not such a number, or one outside `min`..`max`, is shown as the field's error,
 * keeps the model as it was, sets `v-model:invalid` and fails `validate()` and a surrounding `<v-form>`; `error` and
 * `errors` win over that message. A step stays inside `min`..`max` and does not drift (`0.1 + 0.2` is `0.3`).
 * `rules` (they get the model), `validateOn`, `density` and `hideLabel` work as on `UiTextField`; `steppers: false`
 * leaves the two buttons out (a narrow table cell; the keys still step). Other attributes (`name`, `required`,
 * `disabled`, `readonly`, `placeholder`) go to the `<input>`, which is a `spinbutton`. For an amount with a unit kept
 * as integer thousandths use `UiQuantityField`.
 *
 * Use instead of: `UiTextField` with `type="number"` for a count, weight or rate.
 */
const props = withDefaults(
  defineProps<{
    label: string;
    min?: number | undefined;
    max?: number | undefined;
    step?: number;
    decimals?: number | undefined;
    separator?: "." | ",";
    steppers?: boolean;
    hint?: string | undefined;
    help?: string | undefined;
    error?: string | undefined;
    errors?: string[] | undefined;
    rules?: readonly UiFieldRule<number | null>[] | undefined;
    validateOn?: string | undefined;
    density?: "default" | "compact";
    hideLabel?: boolean;
    variant?: "outlined" | "filled";
  }>(),
  {
    min: undefined,
    max: undefined,
    step: 1,
    decimals: undefined,
    separator: ".",
    steppers: true,
    hint: undefined,
    help: undefined,
    error: undefined,
    errors: undefined,
    rules: undefined,
    validateOn: undefined,
    density: "default",
    variant: "outlined",
  },
);
const model = defineModel<number | null>({ default: null });
const invalid = defineModel<boolean>("invalid", { default: false });
const text = useShellText();
const attrs = useAttrs();
const generated = `ui-number-${useId()}`;
const id = typeof attrs.id === "string" ? attrs.id : generated;

const shown = ref(model.value === null ? "" : formatNumber(model.value, props.separator));
const parsed = computed(() => parseNumber(shown.value));
/** What is wrong with the typed text, if anything. */
const problem = computed<string | undefined>(() => {
  const result = parsed.value;
  if (result.kind === "empty") return undefined;
  const whole = props.decimals === 0;
  if (result.kind === "invalid") return whole ? text.numberWhole : text.quantityInvalid;
  if (props.decimals !== undefined && result.places > props.decimals) return whole ? text.numberWhole : fmt(text.numberDecimals, { n: props.decimals });
  if (props.min !== undefined && result.value < props.min) return fmt(text.numberMin, { n: formatNumber(props.min, props.separator) });
  if (props.max !== undefined && result.value > props.max) return fmt(text.numberMax, { n: formatNumber(props.max, props.separator) });
  return undefined;
});
/** The number the text stands for: the model once the watcher below has run (the old one while the text is wrong). */
const current = computed<number | null>(() => {
  if (problem.value !== undefined) return model.value;
  return parsed.value.kind === "ok" ? parsed.value.value : null;
});

watch(
  () => problem.value !== undefined,
  (value) => {
    invalid.value = value;
  },
  { immediate: true },
);
watch(current, (value) => {
  if (value !== model.value) model.value = value;
});
// While the text is wrong the component writes no model, so a change then comes from outside and replaces the text.
watch(model, (value) => {
  if (problem.value !== undefined || value !== current.value) shown.value = value === null ? "" : formatNumber(value, props.separator);
});

const given = computed(() => (props.errors !== undefined && props.errors.length > 0 ? props.errors : props.error ? [props.error] : []));
const checked = useFieldRules(
  // The text too: a rule run again when only the text changed forgets the message about the old text.
  () => [shown.value, current.value],
  () => [
    () => problem.value ?? true,
    ...(props.rules ?? []).map((rule) => () => (typeof rule === "function" ? rule(current.value) : rule)),
  ],
  {
    id,
    external: () => (given.value.length > 0 ? given.value : problem.value === undefined ? [] : [problem.value]),
    reset: () => {
      shown.value = "";
      model.value = null;
    },
    validateOn: () => props.validateOn,
  },
);
defineExpose({ validate: checked.validate, resetValidation: checked.resetValidation });

// On the field's root, not the input: focus may leave from the help or a step button.
const field = useTemplateRef<InstanceType<typeof UiTextField>>("field");
onMounted(() => {
  const element: unknown = field.value?.$el;
  if (element instanceof HTMLElement) element.addEventListener("focusout", checked.onFocusout);
});

const set = (name: string): boolean => attrs[name] !== undefined && attrs[name] !== false && attrs[name] !== null;
const locked = computed(() => set("disabled") || set("readonly"));
const atMin = computed(() => props.min !== undefined && current.value !== null && current.value <= props.min);
const atMax = computed(() => props.max !== undefined && current.value !== null && current.value >= props.max);

function write(value: number): void {
  shown.value = formatNumber(value, props.separator);
  model.value = value;
}

function step(count: number): void {
  if (locked.value) return;
  write(stepNumber(current.value, count, props));
}

const KEY_STEPS: Readonly<Record<string, number>> = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 };

function onKey(event: KeyboardEvent): void {
  if (locked.value || event.ctrlKey || event.metaKey || event.altKey) return;
  const count = KEY_STEPS[event.key];
  const bound = event.key === "Home" ? props.min : event.key === "End" ? props.max : undefined;
  if (count === undefined && (bound === undefined || event.shiftKey)) return;
  event.preventDefault();
  if (bound !== undefined) write(bound);
  else if (count !== undefined) step(count);
}

const inputmode = computed(() => {
  if (props.min !== undefined && props.min < 0) return "text";
  return props.decimals === 0 ? "numeric" : "decimal";
});
</script>

<template>
  <UiTextField
    ref="field"
    :id="id"
    v-bind="attrs"
    v-model="shown"
    class="ui-number"
    :label="label"
    :hint="hint"
    :help="help"
    :errors="checked.messages.value"
    :invalid="checked.invalid.value"
    :density="density"
    :hide-label="hideLabel"
    :variant="variant"
    icon="none"
    :inputmode="inputmode"
    autocomplete="off"
    role="spinbutton"
    :aria-valuenow="current ?? undefined"
    :aria-valuemin="min"
    :aria-valuemax="max"
    :aria-valuetext="shown === '' ? undefined : shown"
    @keydown="onKey"
  >
    <template v-if="steppers" #end>
      <button type="button" class="ui-field__toggle" :aria-label="text.quantityDecrease" :disabled="set('disabled')" :aria-disabled="atMin ? 'true' : undefined" @click="step(-1)">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 13H5v-2h14z" /></svg>
      </button>
      <button type="button" class="ui-field__toggle" :aria-label="text.quantityIncrease" :disabled="set('disabled')" :aria-disabled="atMax ? 'true' : undefined" @click="step(1)">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z" /></svg>
      </button>
    </template>
  </UiTextField>
</template>
