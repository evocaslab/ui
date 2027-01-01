<script setup lang="ts">
import { computed, ref, useId } from "vue";

import "./forms/entity.css";
import type { IconOption } from "./forms/entity";
import { useFieldState } from "./forms/useFieldRules";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";
import UiIcon from "./UiIcon.vue";
import UiTextField from "./UiTextField.vue";

/**
 * Pick one icon of the app's list, or none (`""`): a search box over a grid of native radio buttons, each with its icon
 * and its name, so the keyboard and screen readers work as in any radio group. The app passes `icons` with names in its
 * language; the other texts come from `uiShellConfigKey`; `label` replaces the legend.
 */
const props = withDefaults(
  defineProps<{ icons: readonly IconOption[]; label?: string | undefined; error?: string | undefined; disabled?: boolean | undefined; readonly?: boolean | undefined }>(),
  { label: undefined, error: undefined, disabled: undefined, readonly: undefined },
);
const model = defineModel<string>({ default: "" });
const text = useShellText();
const state = useFieldState(props);
const id = `ui-icons-${useId()}`;

const query = ref("");
const needle = computed(() => query.value.trim().toLocaleLowerCase());
const found = computed(() => props.icons.filter((icon) => icon.name.toLocaleLowerCase().includes(needle.value)));
const options = computed(() => [{ value: "", name: text.iconNone, path: "" }, ...found.value]);
const status = computed(() => {
  if (needle.value === "") return "";
  return found.value.length === 0 ? text.iconNoMatches : fmt(text.iconFound, { n: String(found.value.length) });
});

function pick(value: string, event: Event): void {
  if (!state.readonly.value) model.value = value;
  // A readonly group keeps its choice: a radio has no `readonly` of its own.
  else if (event.target instanceof HTMLInputElement) event.target.checked = false;
}
</script>

<template>
  <fieldset class="ui-iconfield" :disabled="state.disabled.value" :aria-describedby="error ? `${id}-error` : undefined">
    <legend class="ui-iconfield__legend">{{ label ?? text.iconLabel }}</legend>
    <!-- Enter in the search box must not submit the surrounding form. -->
    <UiTextField v-model="query" kind="search" :label="text.iconSearch" :readonly="false" clearable autocomplete="off" @keydown.enter.prevent />
    <p class="ui-iconfield__status" role="status">{{ status }}</p>
    <div class="ui-iconfield__grid">
      <label v-for="option in options" :key="option.value" class="ui-iconfield__tile">
        <input type="radio" class="ui-iconfield__radio" :name="id" :value="option.value" :checked="model === option.value" @change="pick(option.value, $event)" />
        <UiIcon :path="option.path" size="1.5rem" />
        <span>{{ option.name }}</span>
      </label>
    </div>
    <p v-if="error" :id="`${id}-error`" class="ui-iconfield__error">{{ error }}</p>
  </fieldset>
</template>
