<script setup lang="ts" generic="M extends boolean | readonly (string | number)[]">
import { computed, nextTick, onMounted, useAttrs, useId, useTemplateRef, watch } from "vue";

import "./forms/fields.css";
import "./forms/checkbox.css";
import { useFieldRules, useFieldState } from "./forms/useFieldRules";
import type { UiFieldRule } from "./forms/useFieldRules";
import UiHelpHint from "./UiHelpHint.vue";

defineOptions({ inheritAttrs: false });

/**
 * A yes/no choice as a native checkbox, or as a switch (`variant="switch"`, the same input with `role="switch"`: use it
 * for a setting that applies at once, a checkbox for a choice that is sent with a form). The label is always there and
 * is part of the 44 px target; `hideLabel` hides it from sight only, and the `label` slot takes rich text (a link to the
 * terms). `v-model` is a boolean, or, with `value`, a list that the value joins and leaves (several ticks, one model).
 * `indeterminate` shows the mixed state of a "select all" box (checkbox only). `hint`, `error`/`errors`, `invalid`,
 * `help`, `rules` and `validateOn` work as on the text fields: inside a `<v-form>` the field registers with it, so
 * `validate()`, `reset()` and `focusFirstError` work; without Vuetify it needs nothing. Other attributes (`name`,
 * `required`, `disabled`, `readonly`, `aria-label`, `data-testid`) go to the `<input>`; `class` and `style` to the root.
 * A `readonly` box stays focusable and ignores presses. The box shows the model: a parent that refuses a change (a save
 * that failed) sees the box go back. Look: `--ui-check-color` (then `--ui-primary`), `--ui-field-height`,
 * `--ui-field-error`.
 */
const props = withDefaults(
  defineProps<{
    label: string;
    variant?: "checkbox" | "switch";
    /** With a list model: the entry this box adds and removes. */
    value?: string | number | undefined;
    indeterminate?: boolean;
    hint?: string | undefined;
    /** A longer description behind an info button (`UiHelpHint`). */
    help?: string | undefined;
    error?: string | undefined;
    errors?: string[] | undefined;
    /** Mark the field wrong without a message. */
    invalid?: boolean;
    rules?: readonly UiFieldRule<boolean | readonly (string | number)[]>[] | undefined;
    validateOn?: string | undefined;
    hideLabel?: boolean;
  }>(),
  { variant: "checkbox", value: undefined, rules: undefined, validateOn: undefined },
);
defineSlots<{ label?: () => unknown }>();
const model = defineModel<M>({ required: true });
const attrs = useAttrs();

const generated = `ui-check-${useId()}`;
const id = typeof attrs.id === "string" ? attrs.id : generated;
const isSwitch = computed(() => props.variant === "switch");
const checked = computed(() => {
  const now: boolean | readonly (string | number)[] = model.value;
  if (typeof now === "boolean") return now;
  return props.value !== undefined && now.includes(props.value);
});

/** The model after the box was pressed to `on`: the boolean itself, or the list with `value` added or removed. */
function next(on: boolean): boolean | readonly (string | number)[] {
  const now: boolean | readonly (string | number)[] = model.value;
  if (typeof now === "boolean") return on;
  // A list model without `value` has nothing to add or remove: keep its shape.
  if (props.value === undefined) return now;
  const rest = now.filter((entry) => entry !== props.value);
  return on ? [...rest, props.value] : rest;
}

const given = computed(() => (props.errors !== undefined && props.errors.length > 0 ? props.errors : props.error ? [props.error] : []));
const checks = useFieldRules<boolean | readonly (string | number)[]>(model, () => props.rules, {
  id,
  external: () => given.value,
  reset: () => {
    // reason: the empty value has the model's own shape (false, or an empty list)
    model.value = (typeof model.value === "boolean" ? false : []) as M;
  },
  validateOn: () => props.validateOn,
  register: props.rules !== undefined,
});
const messages = checks.messages;
const state = useFieldState(attrs);
const box = useTemplateRef<HTMLInputElement>("box");

/** Put the model back on the DOM box: a press flips it (and clears the mixed state) before the parent answers. */
function sync(): void {
  const element = box.value;
  if (element === null) return;
  element.checked = checked.value;
  element.indeterminate = !isSwitch.value && props.indeterminate === true;
}
onMounted(sync);
watch(() => [checked.value, props.indeterminate, isSwitch.value], sync, { flush: "post" });

function onClick(event: MouseEvent): void {
  // A native checkbox ignores `readonly`; cancelling the click keeps it unchanged.
  if (state.readonly.value) event.preventDefault();
}
async function onChange(event: Event): Promise<void> {
  const element = event.target as HTMLInputElement; // reason: the listener is bound to the input
  // reason: `next` keeps the model's shape (a boolean stays a boolean, a list stays a list)
  model.value = next(element.checked) as M;
  await nextTick();
  sync();
}

defineExpose({ validate: checks.validate, resetValidation: checks.resetValidation });
const isInvalid = computed(() => props.invalid || checks.invalid.value);
const describedBy = computed(() => {
  const own = typeof attrs["aria-describedby"] === "string" ? attrs["aria-describedby"] : "";
  const ids = [props.hint ? `${id}-hint` : "", messages.value.length > 0 ? `${id}-error` : "", own].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
});
const inputAttrs = computed<Record<string, unknown>>(() => {
  const { class: _class, style: _style, ...own } = attrs;
  return state.apply(own);
});
</script>

<template>
  <div
    class="ui-field ui-check"
    :class="[{ 'ui-check--switch': isSwitch, 'ui-check--invalid': isInvalid, 'ui-check--nolabel': hideLabel, 'ui-check--disabled': state.disabled.value }, attrs.class]"
    :style="attrs.style as never"
    @focusout="checks.onFocusout"
  >
    <div class="ui-check__row">
      <label :for="id" class="ui-check__label">
        <input
          v-bind="inputAttrs"
          :id="id"
          ref="box"
          type="checkbox"
          class="ui-check__input"
          :role="isSwitch ? 'switch' : undefined"
          :value="value"
          :checked="checked"
          :aria-invalid="isInvalid ? 'true' : undefined"
          :aria-readonly="state.readonly.value ? 'true' : undefined"
          :aria-describedby="describedBy"
          @click="onClick"
          @change="onChange"
        />
        <span class="ui-check__text" :data-required="state.mark.value"><slot name="label">{{ label }}</slot></span>
      </label>
      <span v-if="help" class="ui-check__help"><UiHelpHint :text="help" :about="label" /></span>
    </div>
    <p v-if="hint" :id="`${id}-hint`" class="ui-field__hint">{{ hint }}</p>
    <div v-if="messages.length > 0" :id="`${id}-error`" class="ui-field__errors">
      <p v-for="(message, at) in messages" :key="at" class="ui-field__error">{{ message }}</p>
    </div>
  </div>
</template>
