<script setup lang="ts">
import { useId } from "vue";

import "./themePanel.css";
import { ICON_CHECK } from "./icons";

/**
 * Internal: one choice among a few as a native radio group (a fieldset with a legend; Tab reaches the group once and
 * the arrow keys move and select). An option may show up to three colour dots; the name is always visible text and the
 * chosen one carries a check mark, so the state is never only a colour. Used by `UiThemePanel`; not exported.
 */
export interface PanelOption {
  value: string;
  label: string;
  /** Colours drawn as dots before the label; decorative. */
  dots?: readonly string[];
}

defineProps<{ legend: string; options: readonly PanelOption[] }>();
const model = defineModel<string>({ required: true });
const name = useId();
</script>

<template>
  <fieldset class="ui-theme-panel__group">
    <legend class="ui-theme-panel__legend">{{ legend }}</legend>
    <div class="ui-theme-panel__options">
      <label v-for="option in options" :key="option.value" class="ui-theme-panel__option">
        <input v-model="model" type="radio" class="ui-theme-panel__radio" :name="name" :value="option.value" />
        <span v-if="option.dots !== undefined" class="ui-theme-panel__dots" aria-hidden="true">
          <span v-for="dot in option.dots" :key="dot" class="ui-theme-panel__dot" :style="{ '--ui-dot': dot }" />
        </span>
        <span class="ui-theme-panel__name">{{ option.label }}</span>
        <svg class="ui-theme-panel__check" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="ICON_CHECK" /></svg>
      </label>
    </div>
  </fieldset>
</template>
