<script setup lang="ts" generic="V extends string | number">
import { computed, useAttrs, useId, useTemplateRef, watchPostEffect } from "vue";

import "./forms/fields.css";
import "./forms/select.css";
import type { UiSelectOption } from "./forms/select";
import { useFieldRules, useFieldState } from "./forms/useFieldRules";
import type { UiFieldRule } from "./forms/useFieldRules";
import { useShellText } from "./shell/shellText";
import UiHelpHint from "./UiHelpHint.vue";

defineOptions({ inheritAttrs: false });

/**
 * A labelled choice from a short list: a native `<select>` inside the box of `UiTextField`, so the platform's own list,
 * keyboard (arrows, type to find, Alt+Down or Space to open) and screen-reader support apply. Same label, `hint`,
 * `help`, `error`/`errors`, `icon`, `variant` and `end` slot as `UiTextField`; the model is the chosen option's `value`
 * with its type kept: a string, or a number (numeric ids need no conversion), `""` for none. Values compare as text, so
 * `1` and `"1"` in one list are the same choice; object values are not supported (use an id). `placeholder` adds a
 * first option with the value `""` (it cannot be picked back when the field is `required`). A value that no option has (a deleted one)
 * shows a disabled option, "No longer available" or `missingLabel`; the model stays, and `required` asks for another. `invalid` marks the field wrong without a message (a form that shows its errors
 * elsewhere); a message always marks it too. Other attributes (`name`, `required`, `disabled`, `autocomplete`) go to the
 * `<select>`. A long list that needs search belongs in a combobox, not here; several choices are `UiMultiSelectField`.
 * `rules`, `validateOn`, `density` and `hideLabel` work as on `UiTextField` (the rules get the model), as do the exposed
 * `validate()` and `resetValidation()`.
 */
const props = withDefaults(
  defineProps<{
    label: string;
    options: readonly UiSelectOption<V>[];
    placeholder?: string | undefined;
    missingLabel?: string | undefined;
    icon?: string | undefined;
    hint?: string | undefined;
    help?: string | undefined;
    error?: string | undefined;
    errors?: string[] | undefined;
    invalid?: boolean;
    rules?: readonly UiFieldRule<V | "">[] | undefined;
    validateOn?: string | undefined;
    density?: "default" | "compact";
    hideLabel?: boolean;
    variant?: "outlined" | "filled";
  }>(),
  { density: "default", variant: "outlined" },
);
const model = defineModel<V | "">({ default: "" });
const attrs = useAttrs();
const text = useShellText();
/** The native select works in text: show the model as text, and map a picked text back to its option's own value. */
const selected = computed<string>({
  get: () => String(model.value),
  set: (picked) => {
    model.value = props.options.find((option) => String(option.value) === picked)?.value ?? "";
  },
});

const generated = `ui-field-${useId()}`;
const id = typeof attrs.id === "string" ? attrs.id : generated;
const path = computed(() => (props.icon === undefined || props.icon === "none" ? "" : props.icon));
const given = computed(() => (props.errors !== undefined && props.errors.length > 0 ? props.errors : props.error ? [props.error] : []));
const checked = useFieldRules<V | "">(model, () => props.rules, {
  id,
  external: () => given.value,
  reset: () => {
    model.value = "";
  },
  validateOn: () => props.validateOn,
  register: props.rules !== undefined,
});
const messages = checked.messages;
const missing = computed(() => selected.value !== "" && props.options.length > 0 && !props.options.some((option) => String(option.value) === selected.value));
const control = useTemplateRef<HTMLSelectElement>("control");
// The browser counts the extra option as a choice; a required field must still ask for a real one.
watchPostEffect(() => control.value?.setCustomValidity(missing.value && required.value ? text.selectMissing : ""));
const state = useFieldState(attrs);
const isInvalid = computed(() => props.invalid || checked.invalid.value);
defineExpose({ validate: checked.validate, resetValidation: checked.resetValidation });
const required = computed(() => attrs.required !== undefined && attrs.required !== false && attrs.required !== null);
const floated = computed(() => model.value !== "" || props.placeholder !== undefined);
const describedBy = computed(() => {
  const own = typeof attrs["aria-describedby"] === "string" ? attrs["aria-describedby"] : "";
  const ids = [props.hint ? `${id}-hint` : "", messages.value.length > 0 ? `${id}-error` : "", own].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
});
const selectAttrs = computed<Record<string, unknown>>(() => {
  const { class: _class, style: _style, ...rest } = attrs;
  // A native <select> has no `readonly`: it is kept from opening and changing below.
  const { readonly: _readonly, ...others } = state.apply(rest);
  return others;
});
/** Readonly: the list does not open and the value does not change, but the field stays focusable and posts its value. */
function blockWhenReadonly(event: Event): void {
  if (state.readonly.value) event.preventDefault();
}
/** Only the keys that open the list or pick from it: Escape still closes a dialog, shortcuts still work. */
function blockKeyWhenReadonly(event: KeyboardEvent): void {
  const picks = /^(?:Arrow.*|Home|End|Page.*|Enter|F4)$/u.test(event.key) || (event.key.length === 1 && !event.ctrlKey && !event.metaKey);
  if (state.readonly.value && picks) event.preventDefault();
}
</script>

<template>
  <div
    class="ui-field ui-select"
    :class="[{ 'ui-field--invalid': isInvalid, 'ui-field--filled': variant === 'filled', 'ui-field--icon': path !== '', 'ui-field--floated': floated, 'ui-field--compact': density === 'compact', 'ui-field--nolabel': hideLabel }, attrs.class]"
    :style="attrs.style as never"
    @focusout="checked.onFocusout"
  >
    <label :for="id" class="ui-field__label">{{ label }}</label>
    <div class="ui-field__box">
      <svg v-if="path !== ''" class="ui-field__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="path" /></svg>
      <span class="ui-select__control">
        <select :id="id" ref="control" v-model="selected" class="ui-field__input ui-select__input" v-bind="selectAttrs" :aria-invalid="isInvalid ? 'true' : undefined" :aria-readonly="state.readonly.value ? 'true' : undefined" :aria-describedby="describedBy" @mousedown="blockWhenReadonly" @keydown="blockKeyWhenReadonly">
          <option v-if="placeholder !== undefined" value="" :disabled="required">{{ placeholder }}</option>
          <option v-if="missing" :value="selected" disabled>{{ missingLabel ?? text.selectMissing }}</option>
          <option v-for="option in options" :key="option.value" :value="String(option.value)" :disabled="option.disabled === true">{{ option.title }}</option>
        </select>
        <svg class="ui-select__chevron" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z" /></svg>
      </span>
      <span v-if="help" class="ui-field__end ui-field__help"><UiHelpHint :text="help" :about="label" /></span>
      <span v-if="$slots.end" class="ui-field__end"><slot name="end" /></span>
    </div>
    <p v-if="hint" :id="`${id}-hint`" class="ui-field__hint">{{ hint }}</p>
    <div v-if="messages.length > 0" :id="`${id}-error`" class="ui-field__errors">
      <p v-for="message in messages" :key="message" class="ui-field__error">{{ message }}</p>
    </div>
  </div>
</template>
