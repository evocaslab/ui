<script setup lang="ts">
import { computed, ref, useId, useTemplateRef, watch } from "vue";

import "./themePanel.css";
import { normalizeHex } from "../forms/colorField";
import { AA_TEXT, checkContrast } from "./themeColors";
import type { ContrastCheck } from "./themeColors";
import { fillText } from "./themePanelText";
import type { ThemePanelText } from "./themePanelText";

/**
 * Internal: a custom colour (native picker plus hex field) that is applied only when it reads at WCAG AA against every
 * colour in `against`. A colour that fails is refused: the model keeps its last good value, a polite status says why
 * and offers the nearest passing colour as a button. Used by `UiThemePanel`; not exported.
 */
const props = withDefaults(
  defineProps<{ label: string; against: readonly string[]; againstName: string; text: ThemePanelText; fallback: string; min?: number }>(),
  { min: AA_TEXT },
);
const model = defineModel<string>({ required: true });

const draft = ref(model.value);
const refusal = ref<{ color: string; check: ContrastCheck } | null>(null);
const invalid = ref(false);
const hexId = useId();
const noteId = useId();

watch(model, (value) => {
  draft.value = value;
  refusal.value = null;
  invalid.value = false;
});

function submit(value: string): void {
  draft.value = value;
  const color = normalizeHex(value);
  invalid.value = value.trim() !== "" && color === null;
  refusal.value = null;
  if (value.trim() === "") model.value = "";
  if (color === null) return;
  const check = checkContrast(color, props.against, props.min);
  if (check.ok) model.value = color;
  else refusal.value = { color, check };
}

const picker = useTemplateRef<HTMLInputElement>("picker");
function clear(): void {
  // The button is disabled from here on, which drops the focus: the picker takes it first.
  picker.value?.focus();
  submit("");
}

function onNative(event: Event): void {
  if (event.target instanceof HTMLInputElement) submit(event.target.value);
}

const nativeValue = computed(() => (normalizeHex(draft.value) ?? normalizeHex(model.value) ?? props.fallback).toLowerCase());
const note = computed(() => {
  if (invalid.value) return props.text.invalidHex;
  const current = refusal.value;
  if (current === null) return "";
  const ratio = (Math.floor(current.check.ratio * 100) / 100).toFixed(2);
  const refused = fillText(props.text.refused, { color: current.color, ratio, min: String(props.min), against: props.againstName });
  return `${refused} ${current.check.nearest === null ? props.text.noNearest : fillText(props.text.nearest, { color: current.check.nearest })}`;
});
</script>

<template>
  <div class="ui-theme-panel__custom">
    <span :id="hexId" class="ui-theme-panel__legend">{{ label }}</span>
    <div class="ui-theme-panel__customrow">
      <input ref="picker" type="color" class="ui-theme-panel__native" :value="nativeValue" :aria-labelledby="hexId" @input="onNative" />
      <input
        type="text"
        class="ui-theme-panel__hex"
        :value="draft"
        maxlength="7"
        autocomplete="off"
        spellcheck="false"
        :aria-label="`${label}: ${text.hexLabel}`"
        :aria-invalid="refusal !== null || invalid"
        :aria-describedby="noteId"
        @input="onNative"
      />
      <button type="button" class="ui-theme-panel__button" :disabled="model === '' && draft === ''" @click="clear">{{ text.clear }}</button>
    </div>
    <p :id="noteId" class="ui-theme-panel__note" role="status">
      {{ note }}
      <button
        v-if="refusal?.check.nearest"
        type="button"
        class="ui-theme-panel__button"
        @click="submit(refusal.check.nearest)"
      >
        {{ fillText(text.use, { color: refusal.check.nearest }) }}
      </button>
    </p>
  </div>
</template>
