<script setup lang="ts" generic="V extends string | number">
import { computed, nextTick, ref, useAttrs, useId, watch } from "vue";

import "./forms/fields.css";
import "./forms/multiSelect.css";
import type { UiSelectOption } from "./forms/select";
import { useFieldPopover } from "./forms/useFieldPopover";
import { useFieldRules, useFieldState } from "./forms/useFieldRules";
import type { UiFieldRule } from "./forms/useFieldRules";
import UiHelpHint from "./UiHelpHint.vue";

defineOptions({ inheritAttrs: false });

/**
 * Several choices from a short list, shown as chips in the box of `UiTextField`. The box is one button (a `combobox`
 * whose value is the chips) that opens a panel of native checkboxes: Down or Up opens it and moves between them, Space
 * toggles one, Home and End jump, Escape or Enter closes it and returns to the button. The panel floats above clipping
 * and scrolling parents. The model is the chosen values with their types kept, in the options' order; `[]` for none.
 * `placeholder` shows while nothing is chosen. `rules` (they get the array), `validateOn`, `density`, `hideLabel`,
 * `hint`, `help`, `error`/`errors`, `invalid`, `icon`, `variant`, the `end` slot and the exposed `validate()` and
 * `resetValidation()` work as on `UiSelectField`. `required` marks the button (`aria-required`; check it with a rule),
 * `disabled` turns it off, `name` adds one hidden input per value for a native form post.
 *
 * Use instead of: a row of loose checkboxes or a `multiple` native select for several choices from a short list.
 */
const props = withDefaults(
  defineProps<{
    label: string;
    options: readonly UiSelectOption<V>[];
    placeholder?: string | undefined;
    icon?: string | undefined;
    hint?: string | undefined;
    help?: string | undefined;
    error?: string | undefined;
    errors?: string[] | undefined;
    invalid?: boolean;
    rules?: readonly UiFieldRule<V[]>[] | undefined;
    validateOn?: string | undefined;
    density?: "default" | "compact";
    hideLabel?: boolean;
    variant?: "outlined" | "filled";
  }>(),
  {
    placeholder: undefined,
    icon: undefined,
    hint: undefined,
    help: undefined,
    error: undefined,
    errors: undefined,
    invalid: false,
    rules: undefined,
    validateOn: undefined,
    density: "default",
    variant: "outlined",
  },
);
const model = defineModel<V[]>({ default: () => [] });
const attrs = useAttrs();

const generated = `ui-multiselect-${useId()}`;
const id = typeof attrs.id === "string" ? attrs.id : generated;
const set = (name: string): boolean => attrs[name] !== undefined && attrs[name] !== false && attrs[name] !== null;
const state = useFieldState(attrs);
const disabled = state.disabled;
const readonly = state.readonly;
const required = computed(() => set("required"));
const name = computed(() => (typeof attrs.name === "string" ? attrs.name : undefined));
const buttonAttrs = computed<Record<string, unknown>>(() => {
  const { class: _class, style: _style, name: _name, required: _required, readonly: _readonly, ...rest } = attrs;
  return state.apply(rest);
});

const chosen = computed(() => props.options.filter((option) => model.value.includes(option.value)));
const path = computed(() => (props.icon === undefined || props.icon === "none" ? "" : props.icon));

const given = computed(() => (props.errors !== undefined && props.errors.length > 0 ? props.errors : props.error ? [props.error] : []));
const checked = useFieldRules<V[]>(model, () => props.rules, {
  id,
  external: () => given.value,
  reset: () => {
    model.value = [];
  },
  validateOn: () => props.validateOn,
  register: props.rules !== undefined,
});
const messages = checked.messages;
const isInvalid = computed(() => props.invalid || checked.invalid.value);
defineExpose({ validate: checked.validate, resetValidation: checked.resetValidation });

const describedBy = computed(() => {
  const own = typeof attrs["aria-describedby"] === "string" ? attrs["aria-describedby"] : "";
  const ids = [props.hint ? `${id}-hint` : "", messages.value.length > 0 ? `${id}-error` : "", own].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
});

const open = ref(false);
const opener = ref<HTMLButtonElement | null>(null);
const panel = ref<HTMLElement | null>(null);
const { popover, reveal } = useFieldPopover(open, panel, {
  opener: () => opener.value,
  outside: () => {
    hide(false);
  },
  matchWidth: true,
});

const boxes = (): HTMLInputElement[] => [...(panel.value?.querySelectorAll<HTMLInputElement>("input:not([disabled])") ?? [])];

function show(start: "chosen" | "last" = "chosen"): void {
  if (disabled.value || readonly.value) return;
  open.value = true;
  void nextTick(() => {
    reveal();
    const all = boxes();
    (start === "last" ? all.at(-1) : (all.find((box) => box.checked) ?? all[0]))?.focus();
  });
}

function hide(returnFocus: boolean): void {
  open.value = false;
  if (returnFocus) opener.value?.focus();
}

watch(disabled, (off) => {
  if (off) hide(false);
});

/** The chosen values in the options' order; a value the options no longer list stays. */
function toggle(value: V, on: boolean): void {
  const next = new Set(model.value);
  if (on) next.add(value);
  else next.delete(value);
  const listed = props.options.map((option) => option.value);
  model.value = [...[...next].filter((item) => !listed.includes(item)), ...listed.filter((item) => next.has(item))];
}

function onChange(value: V, event: Event): void {
  if (event.target instanceof HTMLInputElement) toggle(value, event.target.checked);
}

function onButtonKey(event: KeyboardEvent): void {
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    show(event.key === "ArrowUp" ? "last" : "chosen");
  } else if (event.key === "Escape" && open.value) {
    event.preventDefault();
    event.stopPropagation();
    hide(true);
  }
}

function onPanelKey(event: KeyboardEvent): void {
  if (event.key === "Escape" || event.key === "Enter") {
    event.preventDefault();
    event.stopPropagation();
    hide(true);
    return;
  }
  const all = boxes();
  const at = all.findIndex((box) => box === document.activeElement);
  const moves: Readonly<Record<string, number>> = { ArrowDown: Math.min(at + 1, all.length - 1), ArrowUp: Math.max(at - 1, 0), Home: 0, End: all.length - 1 };
  const next = moves[event.key];
  if (next === undefined) return;
  event.preventDefault();
  all[next]?.focus();
}

/** Tab out of the field closes the panel. */
function onFocusout(event: FocusEvent): void {
  checked.onFocusout(event);
  const root = event.currentTarget;
  if (event.relatedTarget instanceof Node && root instanceof Node && !root.contains(event.relatedTarget)) hide(false);
}
</script>

<template>
  <div
    class="ui-field ui-multiselect"
    :class="[
      {
        'ui-field--invalid': isInvalid,
        'ui-field--filled': variant === 'filled',
        'ui-field--icon': path !== '',
        'ui-field--floated': chosen.length > 0 || placeholder !== undefined,
        'ui-field--compact': density === 'compact',
        'ui-field--nolabel': hideLabel,
      },
      attrs.class,
    ]"
    :style="attrs.style as never"
    @focusout="onFocusout"
  >
    <label :for="id" class="ui-field__label">{{ label }}</label>
    <div class="ui-field__box">
      <svg v-if="path !== ''" class="ui-field__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="path" /></svg>
      <button
        v-bind="buttonAttrs"
        :id="id"
        ref="opener"
        type="button"
        role="combobox"
        class="ui-field__input ui-multiselect__button"
        aria-haspopup="dialog"
        :aria-expanded="open ? 'true' : 'false'"
        :aria-controls="open ? `${id}-panel` : undefined"
        :aria-invalid="isInvalid ? 'true' : undefined"
        :aria-required="required ? 'true' : undefined"
        :aria-readonly="readonly ? 'true' : undefined"
        :aria-describedby="describedBy"
        @click="open ? hide(false) : show()"
        @keydown="onButtonKey"
      >
        <span class="ui-multiselect__value">
          <span v-for="option in chosen" :key="option.value" class="ui-multiselect__chip">{{ option.title }}</span>
          <span v-if="chosen.length === 0 && placeholder !== undefined" class="ui-multiselect__none">{{ placeholder }}</span>
        </span>
        <svg class="ui-multiselect__chevron" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z" /></svg>
      </button>
      <span v-if="help" class="ui-field__end ui-field__help"><UiHelpHint :text="help" :about="label" /></span>
      <span v-if="$slots.end" class="ui-field__end"><slot name="end" /></span>
    </div>
    <div v-if="open" :id="`${id}-panel`" ref="panel" class="ui-multiselect__panel" role="dialog" :aria-label="label" data-ui-field-popup :popover="popover" @keydown="onPanelKey">
      <!-- `mousedown.prevent`: a press on a row keeps the focus in the field in browsers that do not focus a label's box. -->
      <label v-for="option in options" :key="option.value" class="ui-multiselect__option" @mousedown.prevent>
        <input type="checkbox" :checked="model.includes(option.value)" :disabled="option.disabled === true" @change="onChange(option.value, $event)" />
        <span>{{ option.title }}</span>
      </label>
    </div>
    <template v-if="name !== undefined">
      <input v-for="value in model" :key="value" type="hidden" :name="name" :value="value" :disabled="disabled" />
    </template>
    <p v-if="hint" :id="`${id}-hint`" class="ui-field__hint">{{ hint }}</p>
    <div v-if="messages.length > 0" :id="`${id}-error`" class="ui-field__errors">
      <p v-for="message in messages" :key="message" class="ui-field__error">{{ message }}</p>
    </div>
  </div>
</template>
