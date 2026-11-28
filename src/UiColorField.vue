<script setup lang="ts">
import { computed, ref, watch } from "vue";

import "./forms/colorField.css";
import { normalizeHex } from "./forms/colorField";
import type { ColorSwatch } from "./forms/colorField";
import { useShellText } from "./shell/shellText";
import UiTextField from "./UiTextField.vue";

/**
 * Pick a colour: palette swatches (real buttons named by `swatch.name`, `aria-pressed` on the chosen one), any colour
 * (a native colour input plus a hex field) or none. The model is `#RRGGBB` uppercase, `""` for none. The chosen
 * swatch carries a check mark and a ring, so the state is never only a colour. Pick swatch colours with 3:1 contrast
 * against the page. Texts come from `uiShellConfigKey`; `label` replaces the legend.
 */
const props = withDefaults(
  defineProps<{ palette?: readonly ColorSwatch[]; label?: string | undefined; error?: string | undefined; disabled?: boolean }>(),
  { palette: () => [], label: undefined, error: undefined, disabled: false },
);
const model = defineModel<string>({ default: "" });
const text = useShellText();

const hex = ref(model.value);
watch(model, (value) => {
  if (normalizeHex(hex.value) !== value) hex.value = value;
});
const hexError = computed(() => (hex.value.trim() !== "" && normalizeHex(hex.value) === null ? text.colorInvalid : props.error));
const chosen = computed(() => model.value.toUpperCase());
const nativeValue = computed(() => (normalizeHex(model.value) ?? "#3D5A80").toLowerCase());

function pick(color: string): void {
  model.value = color.toUpperCase();
  hex.value = model.value;
}
function onHex(value: string): void {
  hex.value = value;
  const color = normalizeHex(value);
  if (color !== null) model.value = color;
}
function onNative(event: Event): void {
  if (event.target instanceof HTMLInputElement) pick(event.target.value);
}
function clear(): void {
  model.value = "";
  hex.value = "";
}
const CHECK = "M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z";
</script>

<template>
  <fieldset class="ui-color" :disabled="disabled">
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
      <button type="button" class="ui-color__none" :disabled="model === ''" @click="clear">{{ text.colorNone }}</button>
    </div>
    <div class="ui-color__custom">
      <input type="color" class="ui-color__native" :value="nativeValue" :aria-label="text.colorCustom" @input="onNative" />
      <UiTextField :model-value="hex" :label="text.colorHex" icon="none" maxlength="7" autocomplete="off" :error="hexError" @update:model-value="onHex" />
    </div>
  </fieldset>
</template>
