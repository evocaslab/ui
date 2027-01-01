<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useAttrs, useId, useTemplateRef, watch } from "vue";

import "./forms/fields.css";
import { FIELD_KINDS } from "./forms/fieldKinds";
import type { FieldKind } from "./forms/fieldKinds";
import { useFieldRules, useFieldState } from "./forms/useFieldRules";
import type { UiFieldRule } from "./forms/useFieldRules";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";
import { ICON_CHECK } from "./theme/icons";
import UiHelpHint from "./UiHelpHint.vue";

defineOptions({ inheritAttrs: false });

/**
 * `kind="newEmail"` is a change-address field (`type="email"`, `autocomplete="off"`) so a password manager never fills it
 * with the login name; `kind="username"` (a name or an email) gives `autocomplete="username"`, `email` gives `email`.
 * A labelled text input with a leading icon that names the kind of content, and the `type`, `inputmode` and
 * `autocomplete` that go with it (practices/form-fields.md): `kind="email"` gives an envelope and `type="email"`.
 * The label is always visible (an icon or a placeholder never replaces it). `hint` and `error` are read with the
 * field (`aria-describedby`, `aria-invalid`); the error is text, never only a colour. `required` also shows the word
 * "required" beside the label (shell text `fieldRequired`; `""` shows none): set it with a `rules` check too. Other attributes (`name`,
 * `required`, `disabled`, `placeholder`, `maxlength`, `autocomplete`, `inputmode`, `type`) go to the `<input>`, and win
 * over the kind's defaults. `icon="none"` drops the icon, `icon="<svg path>"` swaps it (24x24 viewBox). The `end` slot
 * adds a control after the input; a decorative icon is hidden from assistive technology.
 * `variant="filled"` is the Material/Vuetify look: a tinted box with a bottom line and the label inside it, small above
 * the value while the field is focused or holds a value (it is still always visible); a long one wraps before the
 * `end` controls and the box grows with it. A host's global `input { … }` or `label { … }` rule restyles the field's own
 * parts: exclude `.ui-field__input` and `.ui-field__label` there, as for Vuetify's `.v-field__input`.
 * `multiline` renders a `<textarea>` (`rows`, default 3) with the same label, hint and errors; the kind's `type` is dropped.
 * `counter` writes the number of characters under the field ("12 / 64" with a `maxlength`), read with the field, not
 * announced on each key. `clearable` adds a "Clear <label>" button while there is text (not when disabled or readonly);
 * it empties the field and keeps the focus there. `auto-grow` makes a `multiline` field as tall as its text (from `rows`
 * up to `max-rows`, then it scrolls). A form that must not move when a message appears gets the class
 * `ui-reserve-errors` (or one field does): each field keeps one line free for its error.
 * `errors` is a list of messages (all shown, all read with the field) and wins over `error`. The hint is always visible.
 * `help` puts a longer description behind an info button (`UiHelpHint`, named "About <label>") at the end of the box.
 * Customize with `--ui-field-height`, `--ui-field-radius`, `--ui-field-error`, `--ui-field-bg` and `--ui-field-fg`
 * (under Vuetify: `--ui-field-bg: rgb(var(--v-theme-surface))`, `--ui-field-fg: rgb(var(--v-theme-on-surface))`,
 * `--ui-field-error: rgb(var(--v-theme-error))`).
 * `rules` is Vuetify's array (`true` passes, a string is the message, `false` fails without one); the first failing
 * rule's message shows after the value changed or an attempt to submit (`validateOn`, else the form's `validate-on`),
 * never because the user only passed through the field.
 * Inside a `<v-form>` the field registers with it, so `validate()`, its `v-model` and `reset()` work; pass `[]` when the
 * rules come later. `error`/`errors` win over a rule's message. `validate()` and `resetValidation()` are exposed.
 * `checked` shows a check mark only for an explicit checked state (a server answer); the parent sets `checked` to `false`
 * when the value changes and to `true` when the answer for the current value arrives. `checkRules` (default `false`)
 * opts in to showing the check mark when a `rules` validator ran and passed on a non-empty value. Never show a check
 * mark just because a field is not empty, and do not use `checked` or `checkRules` on ordinary fields without a real
 * check. The check mark carries screen-reader text (`checkedText`, default "Checked") and clears as soon as the value
 * changes.
 * `density="compact"` is the table-cell height (44 px again on a touch screen) and `hideLabel` hides the label from
 * sight only, for a cell whose column header names it. A hint or error takes room only while there is one.
 */
const props = withDefaults(
  defineProps<{
    label: string;
    kind?: FieldKind;
    icon?: string | undefined;
    hint?: string | undefined;
    /** A longer description behind an info button (`UiHelpHint`) at the end of the box; `hint` stays always visible. */
    help?: string | undefined;
    error?: string | undefined;
    errors?: string[] | undefined;
    /** Mark the field wrong without a message. */
    invalid?: boolean;
    /**
     * Show a check mark for an explicit server answer; clears when the value changes. The parent sets `checked` to
     * `false` when the value changes and to `true` when the answer for the current value arrives.
     */
    checked?: boolean;
    /** Opt in to showing the check mark when a `rules` validator ran and passed on a non-empty value (default `false`). */
    checkRules?: boolean;
    /** Screen-reader text for the check mark (default: shell text `fieldChecked`, "Checked"). */
    checkedText?: string | undefined;
    rules?: readonly UiFieldRule<string>[] | undefined;
    validateOn?: string | undefined;
    density?: "default" | "compact";
    hideLabel?: boolean;
    variant?: "outlined" | "filled";
    /** A `<textarea>` instead of an `<input>` (several lines); `rows` sets its height. */
    multiline?: boolean;
    rows?: number;
    counter?: boolean;
    clearable?: boolean;
    autoGrow?: boolean;
    maxRows?: number | undefined;
  }>(),
  { kind: "text", variant: "outlined", rows: 3, rules: undefined, validateOn: undefined, density: "default", maxRows: undefined },
);
const model = defineModel<string>({ default: "" });
const attrs = useAttrs();

const generated = `ui-field-${useId()}`;
const id = typeof attrs.id === "string" ? attrs.id : generated;
const spec = computed(() => FIELD_KINDS[props.kind]);
const path = computed(() => (props.icon === "none" ? "" : (props.icon ?? spec.value.icon)));
const given = computed(() => (props.errors !== undefined && props.errors.length > 0 ? props.errors : props.error ? [props.error] : []));
const fieldRules = useFieldRules(model, () => props.rules, {
  id,
  external: () => given.value,
  reset: () => {
    model.value = "";
  },
  validateOn: () => props.validateOn,
  register: props.rules !== undefined,
});
const messages = fieldRules.messages;
const state = useFieldState(attrs);
const text = useShellText();
const box = useTemplateRef<HTMLInputElement | HTMLTextAreaElement>("control");
const staleCheck = ref(false);
watch([() => props.checked, model], ([checkedNow, valueNow], [checkedBefore, valueBefore]) => {
  if (checkedNow && !checkedBefore) {
    staleCheck.value = false;
    return;
  }
  if (valueNow !== valueBefore) staleCheck.value = true;
});

/** An attribute that says nothing: absent, null (`:maxlength="x ?? null"`) or empty. */
const unset = (value: unknown): boolean => value === undefined || value === null || value === "";
const limit = computed(() => (unset(attrs.maxlength) ? undefined : Number(attrs.maxlength)));
const count = computed(() => String(model.value.length));
const countShown = computed(() => (limit.value === undefined ? count.value : `${count.value} / ${String(limit.value)}`));
const countRead = computed(() => (limit.value === undefined ? fmt(text.fieldCount, { n: count.value }) : fmt(text.fieldCountOf, { n: count.value, max: String(limit.value) })));

const canClear = computed(() => props.clearable && model.value !== "" && !state.disabled.value && !state.readonly.value);
function clear(): void {
  model.value = "";
  box.value?.focus();
}

/** The textarea's height follows its text; `max-height` (from `max-rows`) stops it in CSS. */
function grow(): void {
  const element = box.value;
  if (!props.autoGrow || !(element instanceof HTMLTextAreaElement)) return;
  element.style.height = "auto";
  if (element.scrollHeight > 0) element.style.height = `${String(element.scrollHeight)}px`;
}
onMounted(grow);
watch(model, () => void nextTick(grow));
defineExpose({ validate: fieldRules.validate, resetValidation: fieldRules.resetValidation });
const floated = computed(() => model.value !== "" || !unset(attrs.placeholder));
const isInvalid = computed(() => props.invalid || fieldRules.invalid.value);
const rulesChecked = computed(() => props.checkRules === true && model.value !== "" && fieldRules.passed.value);
const isChecked = computed(() => !isInvalid.value && ((props.checked === true && !staleCheck.value) || rulesChecked.value));
const checkLabel = computed(() => props.checkedText ?? text.fieldChecked);
const describedBy = computed(() => {
  const own = typeof attrs["aria-describedby"] === "string" ? attrs["aria-describedby"] : "";
  const ids = [props.hint ? `${id}-hint` : "", props.counter ? `${id}-count` : "", isChecked.value ? `${id}-checked` : "", messages.value.length > 0 ? `${id}-error` : "", own].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
});
const inputAttrs = computed<Record<string, unknown>>(() => {
  const { class: _class, style: _style, ...own } = attrs;
  const rest = state.apply(own);
  if (props.multiline === true) return { rows: props.rows, ...rest };
  return {
    type: spec.value.type,
    ...(spec.value.inputmode === undefined ? {} : { inputmode: spec.value.inputmode }),
    ...(spec.value.autocomplete === undefined ? {} : { autocomplete: spec.value.autocomplete }),
    ...rest,
  };
});
</script>

<template>
  <div
    class="ui-field"
    :class="[
      { 'ui-field--invalid': isInvalid, 'ui-field--filled': variant === 'filled', 'ui-field--icon': path !== '', 'ui-field--floated': floated, 'ui-field--compact': density === 'compact', 'ui-field--nolabel': hideLabel },
      attrs.class,
    ]"
    :style="attrs.style as never"
    @focusout="fieldRules.onFocusout"
  >
    <label :id="`${id}-label`" :for="id" class="ui-field__label" :data-required="state.mark.value">{{ label }}</label>
    <div class="ui-field__box">
      <svg v-if="path !== ''" class="ui-field__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="path" /></svg>
      <textarea
        v-if="multiline"
        :id="id"
        ref="control"
        v-model="model"
        class="ui-field__input ui-field__input--multiline"
        :class="{ 'ui-field__input--grow': autoGrow }"
        :style="autoGrow && maxRows !== undefined ? { maxHeight: `calc(${maxRows}lh + 1rem)` } : undefined"
        v-bind="inputAttrs"
        :aria-invalid="isInvalid ? 'true' : undefined"
        :aria-describedby="describedBy"
      ></textarea>
      <input
        v-else
        :id="id"
        ref="control"
        v-model="model"
        class="ui-field__input"
        v-bind="inputAttrs"
        :aria-invalid="isInvalid ? 'true' : undefined"
        :aria-describedby="describedBy"
      />
      <span v-if="isChecked" class="ui-field__check" data-testid="field-check">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="ICON_CHECK" /></svg>
        <span :id="`${id}-checked`" class="ui-field__sr">{{ checkLabel }}</span>
      </span>
      <span v-if="canClear" class="ui-field__end">
        <button type="button" class="ui-field__toggle" :aria-label="fmt(text.fieldClear, { n: label })" data-testid="field-clear" @click="clear">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" /></svg>
        </button>
      </span>
      <span v-if="help" class="ui-field__end ui-field__help"><UiHelpHint :text="help" :about="label" /></span>
      <span v-if="$slots.end" class="ui-field__end"><slot name="end" /></span>
    </div>
    <p v-if="hint" :id="`${id}-hint`" class="ui-field__hint">{{ hint }}</p>
    <p v-if="counter" :id="`${id}-count`" class="ui-field__count"><span aria-hidden="true">{{ countShown }}</span><span class="ui-field__sr">{{ countRead }}</span></p>
    <div v-if="messages.length > 0" :id="`${id}-error`" class="ui-field__errors">
      <p v-for="message in messages" :key="message" class="ui-field__error">{{ message }}</p>
    </div>
  </div>
</template>
