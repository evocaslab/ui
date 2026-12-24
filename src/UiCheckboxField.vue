<script setup lang="ts">
import { computed, onMounted, useAttrs, useId, useTemplateRef, watch } from "vue";

import "./forms/checkboxField.css";
import { useFieldRules, useFieldState } from "./forms/useFieldRules";
import type { UiFieldRule } from "./forms/useFieldRules";

defineOptions({ inheritAttrs: false });

/**
 * A labelled checkbox or switch (`variant="switch"` uses a native `<input type="checkbox" role="switch">`).
 * The target row is at least 44 px high; `hint` and `error`/`errors` are read with the control (`aria-describedby`,
 * `aria-invalid`). Supports `indeterminate` (checkbox variant) and Vuetify-style `rules` inside a `<v-form>`, exposing
 * `validate()` and `resetValidation()`. Other attributes (`name`, `disabled`, `required`, `data-testid`) go to the
 * `<input>`. Colours follow `--ui-*` tokens and forced-colors mode; motion respects `prefers-reduced-motion`.
 */
const props = withDefaults(
  defineProps<{
    label: string;
    variant?: "checkbox" | "switch";
    hint?: string | undefined;
    error?: string | undefined;
    errors?: string[] | undefined;
    invalid?: boolean;
    indeterminate?: boolean;
    rules?: readonly UiFieldRule<boolean>[] | undefined;
    validateOn?: string | undefined;
  }>(),
  { variant: "checkbox", hint: undefined, error: undefined, errors: undefined, invalid: false, indeterminate: false, rules: undefined, validateOn: undefined },
);
const model = defineModel<boolean>({ default: false });
const attrs = useAttrs();

const generated = `ui-check-${useId()}`;
const id = typeof attrs.id === "string" ? attrs.id : generated;
const control = useTemplateRef<HTMLInputElement>("control");
const given = computed(() => (props.errors !== undefined && props.errors.length > 0 ? props.errors : props.error ? [props.error] : []));
const checked = useFieldRules(model, () => props.rules, {
  id,
  external: () => given.value,
  reset: () => {
    model.value = false;
  },
  validateOn: () => props.validateOn,
  register: props.rules !== undefined,
});
const messages = checked.messages;
const state = useFieldState(attrs);
const isInvalid = computed(() => props.invalid || checked.invalid.value);

const describedBy = computed(() => {
  const own = typeof attrs["aria-describedby"] === "string" ? attrs["aria-describedby"] : "";
  const ids = [props.hint ? `${id}-hint` : "", messages.value.length > 0 ? `${id}-error` : "", own].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
});

const inputAttrs = computed<Record<string, unknown>>(() => {
  const { class: _class, style: _style, ...own } = attrs;
  return state.apply(own);
});

function syncIndeterminate(): void {
  if (control.value) control.value.indeterminate = props.variant === "checkbox" && props.indeterminate;
}
onMounted(syncIndeterminate);
watch(() => [props.indeterminate, props.variant], syncIndeterminate);

defineExpose({ validate: checked.validate, resetValidation: checked.resetValidation });
</script>

<template>
  <div
    class="ui-check"
    :class="[{ 'ui-check--invalid': isInvalid, 'ui-check--switch': variant === 'switch' }, attrs.class]"
    :style="attrs.style as never"
    @focusout="checked.onFocusout"
  >
    <label :for="id" class="ui-check__label">
      <span v-if="variant === 'switch'" class="ui-check__switch-wrap">
        <input
          :id="id"
          ref="control"
          v-model="model"
          type="checkbox"
          role="switch"
          class="ui-check__input ui-check__input--switch"
          :aria-checked="model ? 'true' : 'false'"
          :aria-invalid="isInvalid ? 'true' : undefined"
          :aria-describedby="describedBy"
          v-bind="inputAttrs"
        />
        <span class="ui-check__track" aria-hidden="true"><span class="ui-check__thumb" /></span>
      </span>
      <input
        v-else
        :id="id"
        ref="control"
        v-model="model"
        type="checkbox"
        class="ui-check__input ui-check__input--checkbox"
        :aria-invalid="isInvalid ? 'true' : undefined"
        :aria-describedby="describedBy"
        v-bind="inputAttrs"
      />
      <span class="ui-check__text">{{ label }}</span>
    </label>
    <p v-if="hint" :id="`${id}-hint`" class="ui-check__hint">{{ hint }}</p>
    <div v-if="messages.length > 0" :id="`${id}-error`" class="ui-check__errors">
      <p v-for="message in messages" :key="message" class="ui-check__error">{{ message }}</p>
    </div>
  </div>
</template>
