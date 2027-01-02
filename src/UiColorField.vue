<script setup lang="ts">
import { computed, ref, useId, useTemplateRef, watch } from "vue";

import "./forms/colorField.css";
import { normalizeHex } from "./forms/colorField";
import type { ColorSwatch } from "./forms/colorField";
import { useFieldState } from "./forms/useFieldRules";
import { useSubmitBlock } from "./forms/useSubmitBlock";
import { useShellText } from "./shell/shellText";
import UiTextField from "./UiTextField.vue";

/**
 * Pick a colour: palette swatches (real buttons named by `swatch.name`, `aria-pressed` on the chosen one), any colour
 * (a native colour input plus a hex field) or none. The model is `#RRGGBB` uppercase, `""` for none. The chosen
 * swatch carries a check mark and a ring, so the state is never only a colour. Pick swatch colours with 3:1 contrast
 * against the page. Texts come from `uiShellConfigKey`; `label` replaces the legend.
 */
const props = withDefaults(
  defineProps<{ palette?: readonly ColorSwatch[]; label?: string | undefined; error?: string | undefined; disabled?: boolean | undefined; readonly?: boolean | undefined }>(),
  { palette: () => [], label: undefined, error: undefined, disabled: undefined, readonly: undefined },
);
const model = defineModel<string>({ default: "" });
const emit = defineEmits<{ "update:invalid": [invalid: boolean] }>();
const text = useShellText();
/** `disabled` and `readonly` follow a surrounding `<v-form>` unless the field sets them. */
const state = useFieldState(props);

const hex = ref(model.value);
watch(model, (value) => {
  if (normalizeHex(hex.value) !== value) hex.value = value;
});
/** Typed text that is not a colour: the model still holds the old one, so a save now would store that silently. */
const typedBad = computed(() => !state.disabled.value && !state.readonly.value && hex.value.trim() !== "" && normalizeHex(hex.value) === null);
const hexError = computed(() => (typedBad.value ? text.colorInvalid : props.error));

const hexId = `ui-color-hex-${useId()}`;
const root = useTemplateRef<HTMLFieldSetElement>("root");
useSubmitBlock({ model, inputId: hexId, root, message: () => (typedBad.value ? text.colorInvalid : undefined), invalid: (bad) => emit("update:invalid", bad) });
const chosen = computed(() => model.value.toUpperCase());
const nativeValue = computed(() => (normalizeHex(model.value) ?? "#3D5A80").toLowerCase());

const picker = useTemplateRef<HTMLInputElement>("picker");

function pick(color: string): void {
  if (state.readonly.value) return;
  model.value = color.toUpperCase();
  hex.value = model.value;
}
function onHex(value: string): void {
  if (state.readonly.value) return;
  hex.value = value;
  // An emptied box means no colour: keeping the old one would save it silently.
  const color = value.trim() === "" ? "" : normalizeHex(value);
  if (color !== null) model.value = color;
}
function onNative(event: Event): void {
  if (event.target instanceof HTMLInputElement) pick(event.target.value);
}
function clear(): void {
  if (state.readonly.value) return;
  // The button is disabled from here on, which drops the focus: the picker takes it first.
  picker.value?.focus();
  model.value = "";
  hex.value = "";
}
const CHECK = "M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z";
</script>

<template>
  <fieldset ref="root" class="ui-color" :disabled="state.disabled.value">
    <legend class="ui-color__legend">{{ label ?? text.colorLabel }}</legend>
    <div class="ui-color__row">
      <button
        v-for="swatch in palette"
        :key="swatch.color"
        type="button"
        class="ui-color__swatch"
        :style="{ '--ui-color-swatch': swatch.color }"
        :aria-label="text.colorPick.replace('{n}', swatch.name)"
        :aria-pressed="chosen === swatch.color.toUpperCase()"
        @click="pick(swatch.color)"
      >
        <svg v-if="chosen === swatch.color.toUpperCase()" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="CHECK" /></svg>
      </button>
      <button type="button" class="ui-color__none" :disabled="model === '' && hex === ''" @click="clear">{{ text.colorNone }}</button>
    </div>
    <div class="ui-color__custom">
      <input ref="picker" type="color" class="ui-color__native" :value="nativeValue" :aria-label="text.colorCustom" :disabled="state.readonly.value" @input="onNative" />
      <UiTextField :id="hexId" :model-value="hex" :readonly="state.readonly.value" :label="text.colorHex" icon="none" maxlength="7" autocomplete="off" :error="hexError" @update:model-value="onHex" />
    </div>
  </fieldset>
</template>
