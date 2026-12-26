<script setup lang="ts">
import "./shell/shell.css";
import { computed, ref, useAttrs, useId, watch } from "vue";

import { fromMilli, parseQuantity, quantityStep } from "./forms/quantity";
import { useFieldRules, useFieldState } from "./forms/useFieldRules";
import type { UiFieldRule } from "./forms/useFieldRules";
import { useShellText } from "./shell/shellText";
import UiTextField from "./UiTextField.vue";

/**
 * A labelled quantity field: type a decimal with a comma or a dot (`1,5`, `0.25`), or step it with the − and +
 * buttons or the Up and Down keys. The model is integer thousandths (`1500` for `1.5`, so `0.1 + 0.2` stays `0.3`) or
 * `null` when the field is empty ("by eye"). The step is `quantityStep(unit)` whole units: 50 for g and ml, 1 for
 * anything else; it never goes below 0. A screen reader hears the new value after − or +, and the
 * field's label in the name of each button. Text that is not a quantity (letters, a sign, more than three decimals) keeps
 * the model as it was and shows the invalid-quantity text (shell text `quantityInvalid`) as the field's error; `error` wins
 * over it. `v-model:invalid` is `true` exactly while the typed text is not a quantity (`false` once it parses or is
 * empty, or after a step), so a form can block saving. `separator` sets the decimal mark the step buttons write. Other
 * attributes (`name`, `required`, `disabled`, `placeholder`) go to the `<input>`; `disabled` also turns off the − and + buttons and the Up and Down keys.
 * `rules` (they get the model, `number | null`) and `validateOn` work as on `UiTextField`. The field always joins a
 * surrounding `<v-form>`, because its own text can be wrong: that fails `validate()` and the form. `errors` is a list of
 * messages that wins over `error`. `<v-form disabled>` and `readonly` apply as to `UiTextField`.
 * `validate()` and `resetValidation()` are exposed.
 */
const props = withDefaults(
  defineProps<{
    label: string;
    unit?: string;
    hint?: string | undefined;
    error?: string | undefined;
    errors?: string[] | undefined;
    rules?: readonly UiFieldRule<number | null>[] | undefined;
    validateOn?: string | undefined;
    separator?: "." | ",";
    variant?: "outlined" | "filled";
  }>(),
  { unit: "", hint: undefined, error: undefined, errors: undefined, rules: undefined, validateOn: undefined, separator: ".", variant: "outlined" },
);
const model = defineModel<number | null>({ default: null });
const text = useShellText();

const shown = ref(model.value === null ? "" : fromMilli(model.value, props.separator));
const parsed = computed(() => parseQuantity(shown.value));
const given = computed(() => (props.errors !== undefined && props.errors.length > 0 ? props.errors : props.error ? [props.error] : []));
const problem = computed(() => (parsed.value.kind === "invalid" ? text.quantityInvalid : undefined));
const attrs = useAttrs();
const generated = `ui-quantity-${useId()}`;
const id = typeof attrs.id === "string" ? attrs.id : generated;
const checked = useFieldRules<number | null>(model, () => props.rules, {
  id,
  external: () => (given.value.length > 0 ? given.value : problem.value === undefined ? [] : [problem.value]),
  blocking: () => (problem.value === undefined ? [] : [problem.value]),
  reset: () => {
    shown.value = "";
    model.value = null;
  },
  validateOn: () => props.validateOn,
});
defineExpose({ validate: checked.validate, resetValidation: checked.resetValidation });
const state = useFieldState(attrs);
const invalid = defineModel<boolean>("invalid", { default: false });

watch(
  () => parsed.value.kind === "invalid",
  (value) => {
    invalid.value = value;
  },
  { immediate: true },
);

watch(shown, () => {
  const result = parsed.value;
  if (result.kind === "empty") model.value = null;
  else if (result.kind === "ok") model.value = result.milli;
});
watch(model, (value) => {
  const result = parsed.value;
  const current = result.kind === "ok" ? result.milli : null;
  if (value !== current && (value !== null || result.kind !== "invalid")) {
    shown.value = value === null ? "" : fromMilli(value, props.separator);
  }
});

/** `disabled` falls through to the `<input>`; the − and + buttons and the Up/Down keys follow it, and `readonly` stops them. */
const disabled = state.disabled;

function step(direction: 1 | -1): void {
  if (disabled.value || state.readonly.value) return;
  const base = model.value ?? 0;
  const next = Math.max(0, base + direction * quantityStep(props.unit) * 1000);
  model.value = next;
  shown.value = fromMilli(next, props.separator);
}

/** The buttons keep the focus, so the changed input is not read by itself; the arrow keys are pressed inside it. */
const announced = ref("");
function press(direction: 1 | -1): void {
  step(direction);
  announced.value = `${props.label}: ${shown.value} ${props.unit}`.trim();
}

function onKey(event: KeyboardEvent): void {
  if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    event.preventDefault();
    step(event.key === "ArrowUp" ? 1 : -1);
  }
}
</script>

<template>
  <UiTextField
    v-model="shown"
    class="ui-quantity"
    :label="unit === '' ? label : `${label} (${unit})`"
    :hint="hint"
    :id="id"
    :errors="checked.messages.value"
    :invalid="checked.invalid.value"
    @focusout="checked.onFocusout"
    :variant="variant"
    icon="none"
    inputmode="decimal"
    autocomplete="off"
    @keydown="onKey"
  >
    <template #end>
      <button type="button" class="ui-field__toggle" :id="`${id}-down`" :aria-label="text.quantityDecrease" :aria-labelledby="`${id}-down ${id}-label`" :disabled="disabled" @click="press(-1)">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 13H5v-2h14z" /></svg>
      </button>
      <button type="button" class="ui-field__toggle" :id="`${id}-up`" :aria-label="text.quantityIncrease" :aria-labelledby="`${id}-up ${id}-label`" :disabled="disabled" @click="press(1)">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z" /></svg>
      </button>
      <span class="ui-sr" role="status">{{ announced }}</span>
    </template>
  </UiTextField>
</template>
