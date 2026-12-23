<script setup lang="ts" generic="V extends string | number">
import { computed, nextTick, ref, useAttrs, useId, watch } from "vue";

import "./forms/fields.css";
import "./forms/select.css";
import "./forms/combobox.css";
import type { UiSelectOption } from "./forms/select";
import { useFieldPopover } from "./forms/useFieldPopover";
import { useFieldRules, useFieldState } from "./forms/useFieldRules";
import type { UiFieldRule } from "./forms/useFieldRules";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";
import UiHelpHint from "./UiHelpHint.vue";

defineOptions({ inheritAttrs: false });

/**
 * One choice from a long list, found by typing: a text input with a list of the matching options (the ARIA combobox
 * pattern). The model, `options`, `placeholder`, `hint`, `help`, `error`/`errors`, `invalid`, `rules`, `validateOn`,
 * `density`, `hideLabel`, `icon`, `variant`, the `end` slot and the exposed `validate()` and `resetValidation()` are
 * those of `UiSelectField`. Typing keeps the options whose title contains the text (any case). Up and Down move through
 * them, Enter takes one, Escape closes the list and restores the chosen title, a second Escape clears the choice.
 * Leaving the field takes an option whose title was typed in full, clears the choice when the text is empty, and
 * otherwise puts the chosen title back. `name` posts the value in a hidden input, `""` while the model is not one of
 * the options (say, the chosen one was removed); `required` then stops the form, as it does for an empty field.
 * Options that come from a server belong in `UiAddressSearch`'s pattern, not here.
 *
 * Use instead of: `UiSelectField` when the list is too long to scroll (countries, users, products).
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
    rules?: readonly UiFieldRule<V | "">[] | undefined;
    validateOn?: string | undefined;
    density?: "default" | "compact";
    hideLabel?: boolean;
    variant?: "outlined" | "filled";
  }>(),
  { placeholder: undefined, icon: undefined, hint: undefined, help: undefined, error: undefined, errors: undefined, invalid: false, rules: undefined, validateOn: undefined, density: "default", variant: "outlined" },
);
const model = defineModel<V | "">({ default: "" });
const attrs = useAttrs();
const text = useShellText();

const generated = `ui-combobox-${useId()}`;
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
const state = useFieldState(attrs);
const isInvalid = computed(() => props.invalid || checked.invalid.value);
defineExpose({ validate: checked.validate, resetValidation: checked.resetValidation });
const required = computed(() => attrs.required !== undefined && attrs.required !== false && attrs.required !== null);
const name = computed(() => (typeof attrs.name === "string" ? attrs.name : undefined));

const chosen = computed(() => props.options.find((option) => option.value === model.value));
const chosenTitle = computed(() => chosen.value?.title ?? "");
const posted = computed(() => chosen.value?.value ?? "");
/** The text in the input: what is being typed, else the chosen option's title. */
const typed = ref<string | null>(null);
const shown = computed(() => typed.value ?? chosenTitle.value);
const open = ref(false);
const active = ref(-1);
const fold = (value: string): string => value.trim().toLocaleLowerCase();
const matches = computed(() => {
  const wanted = fold(typed.value ?? "");
  return wanted === "" ? props.options : props.options.filter((option) => fold(option.title).includes(wanted));
});
const activeId = computed(() => (open.value && matches.value[active.value] !== undefined ? `${id}-${String(active.value)}` : undefined));
const status = computed(() => {
  if (!open.value) return "";
  const n = matches.value.length;
  if (n === 0) return text.comboboxEmpty;
  return fmt(n === 1 ? text.comboboxResultsOne : text.comboboxResults, { n });
});

const input = ref<HTMLInputElement | null>(null);
const panel = ref<HTMLElement | null>(null);
const { popover, reveal } = useFieldPopover(open, panel, {
  opener: () => input.value,
  outside: () => {
    open.value = false;
  },
  matchWidth: true,
});

function scrollToActive(): void {
  void nextTick(() => document.getElementById(`${id}-${String(active.value)}`)?.scrollIntoView?.({ block: "nearest" }));
}

function show(): void {
  if (open.value || state.disabled.value || state.readonly.value) return;
  open.value = true;
  active.value = matches.value.findIndex((option) => option.value === model.value);
  void nextTick(() => {
    reveal();
    scrollToActive();
  });
}

function close(): void {
  open.value = false;
  active.value = -1;
}

function take(option: UiSelectOption<V> | undefined): void {
  if (option === undefined || option.disabled === true) return;
  model.value = option.value;
  typed.value = null;
  close();
}

/** Settle the typed text when the field is left (see the doc above). */
function settle(): void {
  if (typed.value === null) return;
  const wanted = fold(typed.value);
  if (wanted === "") model.value = "";
  else model.value = props.options.find((option) => option.disabled !== true && fold(option.title) === wanted)?.value ?? model.value;
  typed.value = null;
}

function onInput(event: Event): void {
  typed.value = (event.target as HTMLInputElement).value;
  if (!open.value) show();
  active.value = typed.value === "" ? -1 : matches.value.findIndex((option) => option.disabled !== true);
}

/** The next option that can be taken, `step` away from the marked one, round the ends. */
function move(step: 1 | -1): void {
  const n = matches.value.length;
  let at = active.value < 0 && step === -1 ? n : active.value;
  for (let tried = 0; tried < n; tried += 1) {
    at = (at + step + n) % n;
    if (matches.value[at]?.disabled !== true) {
      active.value = at;
      scrollToActive();
      return;
    }
  }
}

function escape(event: KeyboardEvent): void {
  if (open.value) {
    close();
    typed.value = null;
  } else if (shown.value !== "" && !state.readonly.value) {
    typed.value = null;
    model.value = "";
  } else return;
  // The key was used here: a dialog around the field stays open.
  event.preventDefault();
  event.stopPropagation();
}

function onKey(event: KeyboardEvent): void {
  // Enter, Escape and the arrows belong to the input method while it composes a character.
  if (event.isComposing) return;
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const wasOpen = open.value;
    show();
    // Alt+Down only opens; a plain arrow also marks an option.
    if (open.value && !event.altKey && (wasOpen || active.value < 0)) move(event.key === "ArrowDown" ? 1 : -1);
  } else if (event.key === "Enter" && open.value) {
    event.preventDefault();
    take(matches.value[active.value]);
  } else if (event.key === "Escape") escape(event);
}

function onFocusout(event: FocusEvent): void {
  checked.onFocusout(event);
  const root = event.currentTarget;
  if (root instanceof Node && event.relatedTarget instanceof Node && root.contains(event.relatedTarget)) return;
  settle();
  close();
}

watch(model, () => {
  typed.value = null;
});
watch(state.disabled, (off) => {
  if (off) close();
});

const describedBy = computed(() => {
  const own = typeof attrs["aria-describedby"] === "string" ? attrs["aria-describedby"] : "";
  const ids = [props.hint ? `${id}-hint` : "", messages.value.length > 0 ? `${id}-error` : "", own].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
});
const inputAttrs = computed<Record<string, unknown>>(() => {
  const { class: _class, style: _style, name: _name, required: _required, ...rest } = attrs;
  return state.apply(rest);
});
</script>

<template>
  <div
    class="ui-field ui-select ui-combobox"
    :class="[{ 'ui-field--invalid': isInvalid, 'ui-field--filled': variant === 'filled', 'ui-field--icon': path !== '', 'ui-field--floated': shown !== '' || placeholder !== undefined, 'ui-field--compact': density === 'compact', 'ui-field--nolabel': hideLabel }, attrs.class]"
    :style="attrs.style as never"
    @focusout="onFocusout"
  >
    <label :for="id" class="ui-field__label">{{ label }}</label>
    <div class="ui-field__box">
      <svg v-if="path !== ''" class="ui-field__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="path" /></svg>
      <span class="ui-select__control">
        <input
          v-bind="inputAttrs"
          :id="id"
          ref="input"
          class="ui-field__input ui-select__input ui-combobox__input"
          type="text"
          role="combobox"
          autocomplete="off"
          aria-autocomplete="list"
          :aria-expanded="open"
          :aria-controls="open ? `${id}-list` : undefined"
          :aria-activedescendant="activeId"
          :aria-invalid="isInvalid ? 'true' : undefined"
          :required="required"
          :aria-required="required ? 'true' : undefined"
          :aria-describedby="describedBy"
          :placeholder="placeholder"
          :value="shown"
          @input="onInput"
          @keydown="onKey"
          @click="show"
        />
        <svg class="ui-select__chevron" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z" /></svg>
      </span>
      <span v-if="help" class="ui-field__end ui-field__help"><UiHelpHint :text="help" :about="label" /></span>
      <span v-if="$slots.end" class="ui-field__end"><slot name="end" /></span>
    </div>
    <!-- `mousedown.prevent`: a press in the panel keeps the focus in the input. -->
    <div v-if="open" ref="panel" class="ui-combobox__panel" data-ui-field-popup :popover="popover" @mousedown.prevent>
      <ul :id="`${id}-list`" class="ui-combobox__list" role="listbox" :aria-label="label">
        <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/interactive-supports-focus -- APG combobox: options are never focused, the input keeps focus (aria-activedescendant) and handles the keys; click is the mouse shortcut -->
        <li
          v-for="(option, index) in matches"
          :id="`${id}-${index}`"
          :key="option.value"
          class="ui-combobox__option"
          role="option"
          :aria-selected="index === active"
          :aria-disabled="option.disabled === true ? 'true' : undefined"
          :data-chosen="option.value === model"
          @click="take(option)"
        >
          {{ option.title }}
        </li>
      </ul>
      <p v-if="matches.length === 0" class="ui-combobox__empty" aria-hidden="true">{{ text.comboboxEmpty }}</p>
    </div>
    <span class="ui-field__sr" role="status">{{ status }}</span>
    <input v-if="name !== undefined" type="hidden" :name="name" :value="posted" :disabled="state.disabled.value" />
    <p v-if="hint" :id="`${id}-hint`" class="ui-field__hint">{{ hint }}</p>
    <div v-if="messages.length > 0" :id="`${id}-error`" class="ui-field__errors">
      <p v-for="message in messages" :key="message" class="ui-field__error">{{ message }}</p>
    </div>
  </div>
</template>
