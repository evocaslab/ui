<script setup lang="ts">
import { computed, ref, useAttrs, watch } from "vue";

import { fromMilli, parseQuantity, quantityStep } from "./forms/quantity";
import { useShellText } from "./shell/shellText";
import UiTextField from "./UiTextField.vue";

/**
 * A labelled quantity field: type a decimal with a comma or a dot (`1,5`, `0.25`), or step it with the − and +
 * buttons or the Up and Down keys. The model is integer thousandths (`1500` for `1.5`, so `0.1 + 0.2` stays `0.3`) or
 * `null` when the field is empty ("by eye"). The step is `quantityStep(unit)` whole units: 50 for g and ml, 1 for
 * anything else; it never goes below 0. Text that is not a quantity (letters, a sign, more than three decimals) keeps
 * the model as it was and shows the invalid-quantity text (shell text `quantityInvalid`) as the field's error; `error` wins
 * over it. `v-model:invalid` is `true` exactly while the typed text is not a quantity (`false` once it parses or is
 * empty, or after a step), so a form can block saving. `separator` sets the decimal mark the step buttons write. Other
 * attributes (`name`, `required`, `disabled`, `placeholder`) go to the `<input>`; `disabled` also turns off the − and + buttons and the Up and Down keys.
 */
const props = withDefaults(
  defineProps<{
    label: string;
    unit?: string;
    hint?: string | undefined;
    error?: string | undefined;
    separator?: "." | ",";
    variant?: "outlined" | "filled";
  }>(),
  { unit: "", hint: undefined, error: undefined, separator: ".", variant: "outlined" },
);
const model = defineModel<number | null>({ default: null });
const text = useShellText();

const shown = ref(model.value === null ? "" : fromMilli(model.value, props.separator));
const parsed = computed(() => parseQuantity(shown.value));
const message = computed(() => props.error ?? (parsed.value.kind === "invalid" ? text.quantityInvalid : undefined));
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

const attrs = useAttrs();
/** `disabled` falls through to the `<input>`; the − and + buttons and the Up/Down keys follow it. */
const disabled = computed(() => attrs.disabled !== undefined && attrs.disabled !== false && attrs.disabled !== null);

function step(direction: 1 | -1): void {
  if (disabled.value) return;
  const base = model.value ?? 0;
  const next = Math.max(0, base + direction * quantityStep(props.unit) * 1000);
  model.value = next;
  shown.value = fromMilli(next, props.separator);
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
    :error="message"
    :variant="variant"
    icon="none"
    inputmode="decimal"
    autocomplete="off"
    @keydown="onKey"
  >
    <template #end>
      <button type="button" class="ui-field__toggle" :aria-label="text.quantityDecrease" :disabled="disabled" @click="step(-1)">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 13H5v-2h14z" /></svg>
      </button>
      <button type="button" class="ui-field__toggle" :aria-label="text.quantityIncrease" :disabled="disabled" @click="step(1)">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z" /></svg>
      </button>
    </template>
  </UiTextField>
</template>
