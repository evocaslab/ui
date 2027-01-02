<script setup lang="ts" generic="R extends UiAddressResult">
import { computed, nextTick, ref, useAttrs, useId } from "vue";

import "./forms/fields.css";
import "./forms/addressSearch.css";
import { useAddressSearch, type UiAddressResult, type UiAddressSearchFn } from "./forms/addressSearch";
import { givenMessages, type UiFieldProps } from "./forms/fieldProps";
import { useFieldRules, useFieldState } from "./forms/useFieldRules";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";

/**
 * An address (or place) search field over the app's async `search(query, signal)`: a combobox with a list of results.
 * Typing waits `delay` ms (400) and needs `min-length` characters (3) before it calls; an older call is aborted. Arrow
 * Up and Down move through the results, Enter takes one (`select`, with the app's whole result object), Escape closes
 * the list, then clears the field. Loading, nothing found and a failed search (with a retry button; Enter retries too)
 * are written in the list and announced. `v-model` is the typed text. The `credit` slot is under the results, for what
 * the app's geocoder asks to show; the `result` slot draws one result. No map and no geocoder are built in.
 * `error`, `errors`, `invalid`, `rules` (they get the typed text) and `validateOn` work as on `UiTextField`; `validate()` and
 * `resetValidation()` are exposed. `class` and `style` stay on the field, other attributes (`id`, `name`, `disabled`,
 * `readonly`, `required`) go to the input.
 */
defineOptions({ inheritAttrs: false });
const props = withDefaults(
  defineProps<UiFieldProps<string> & {
    search: UiAddressSearchFn<R>;
    placeholder?: string | undefined;
    minLength?: number;
    delay?: number;
  }>(),
  { hint: undefined, error: undefined, errors: undefined, rules: undefined, validateOn: undefined, placeholder: undefined, minLength: 3, delay: 400 },
);
const emit = defineEmits<{ select: [result: R] }>();
const model = defineModel<string>({ default: "" });

const text = useShellText();
const attrs = useAttrs();
const generated = `ui-search-${useId()}`;
const id = typeof attrs.id === "string" ? attrs.id : generated;
const open = ref(false);
const active = ref(-1);
const { state, run, retry, cancel } = useAddressSearch<R>({ search: () => props.search, delay: () => props.delay, minLength: () => props.minLength });

const checked = useFieldRules<string>(model, () => props.rules, {
  id,
  external: () => givenMessages(props),
  reset: () => {
    cancel();
    open.value = false;
    model.value = "";
  },
  validateOn: () => props.validateOn,
  register: props.rules !== undefined,
});
defineExpose({ validate: checked.validate, resetValidation: checked.resetValidation });
const fieldState = useFieldState(attrs);
const isInvalid = computed(() => props.invalid || checked.invalid.value);
const inputAttrs = computed<Record<string, unknown>>(() => {
  const { class: _class, style: _style, ...own } = attrs;
  return fieldState.apply(own);
});
const describedBy = computed(() => {
  const own = typeof attrs["aria-describedby"] === "string" ? attrs["aria-describedby"] : "";
  return [props.hint ? `${id}-hint` : "", checked.messages.value.length > 0 ? `${id}-error` : "", own].filter(Boolean).join(" ") || undefined;
});

const popup = computed(() => open.value && state.value.kind !== "idle");
const results = computed<readonly R[]>(() => (state.value.kind === "done" ? state.value.results : []));
const expanded = computed(() => popup.value && results.value.length > 0);
const activeId = computed(() => (expanded.value && active.value >= 0 ? `${id}-${active.value}` : undefined));
const message = computed(() => {
  if (!popup.value) return "";
  if (state.value.kind === "loading") return text.searchLoading;
  if (state.value.kind === "error") return text.searchFailed;
  const n = results.value.length;
  if (n === 0) return text.searchEmpty;
  return fmt(n === 1 ? text.searchResultsOne : text.searchResults, { n });
});

function onInput(event: Event): void {
  // Kept in a local: with `v-model` bound, `model.value` reads the old text until the parent has rendered.
  const typed = (event.target as HTMLInputElement).value;
  model.value = typed;
  open.value = true;
  active.value = -1;
  run(typed);
}

function take(result: R | undefined): void {
  if (result === undefined) return;
  cancel();
  open.value = false;
  model.value = result.label;
  emit("select", result);
}

function move(step: 1 | -1): void {
  const n = results.value.length;
  if (n === 0) return;
  if (!open.value) open.value = true;
  if (active.value < 0) active.value = step === 1 ? 0 : n - 1;
  else active.value = (active.value + step + n) % n;
  void nextTick(() => document.getElementById(`${id}-${active.value}`)?.scrollIntoView?.({ block: "nearest" }));
}

function escape(event: KeyboardEvent): void {
  if (popup.value) {
    cancel();
    open.value = false;
  } else if (model.value !== "") {
    model.value = "";
    run("");
  } else return;
  // The key was used here: a dialog around the field stays open.
  event.preventDefault();
  event.stopPropagation();
}

function enter(event: KeyboardEvent): void {
  if (!popup.value) return;
  if (state.value.kind === "error") retry();
  else if (active.value >= 0) take(results.value[active.value]);
  else return;
  event.preventDefault();
}

function onKey(event: KeyboardEvent): void {
  if (fieldState.disabled.value || fieldState.readonly.value) return;
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    move(event.key === "ArrowDown" ? 1 : -1);
  } else if (event.key === "Enter") enter(event);
  else if (event.key === "Escape") escape(event);
}

function onFocusOut(event: FocusEvent): void {
  if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) open.value = false;
  checked.onFocusout(event);
}
</script>

<template>
  <div class="ui-field ui-search" :class="[{ 'ui-field--invalid': isInvalid }, attrs.class]" :style="attrs.style as never" @focusout="onFocusOut">
    <label :for="id" class="ui-field__label" :data-required="fieldState.mark.value">{{ label }}</label>
    <div class="ui-field__box">
      <input
        v-bind="inputAttrs"
        :id="id"
        class="ui-field__input"
        type="text"
        role="combobox"
        autocomplete="off"
        inputmode="search"
        aria-autocomplete="list"
        :aria-expanded="expanded"
        :aria-controls="`${id}-list`"
        :aria-activedescendant="activeId"
        :aria-invalid="isInvalid ? 'true' : undefined"
        :aria-describedby="describedBy"
        :placeholder="placeholder"
        :value="model"
        @input="onInput"
        @keydown="onKey"
      />
    </div>
    <p v-if="hint" :id="`${id}-hint`" class="ui-field__hint">{{ hint }}</p>
    <div v-if="checked.messages.value.length > 0" :id="`${id}-error`" class="ui-field__errors">
      <p v-for="message in checked.messages.value" :key="message" class="ui-field__error">{{ message }}</p>
    </div>
    <div class="ui-search__anchor">
      <div class="ui-search__popup" :class="{ 'ui-search__popup--open': popup }">
        <ul v-show="expanded" :id="`${id}-list`" class="ui-search__list" role="listbox" :aria-label="label">
          <li
            v-for="(result, index) in results"
            :id="`${id}-${index}`"
            :key="result.id"
            class="ui-search__option"
            role="option"
            tabindex="-1"
            :aria-selected="index === active"
            @mousedown.prevent
            @mousemove="active = index"
            @click="take(result)"
            @keydown.enter="take(result)"
          >
            <slot name="result" :result="result">
              <span>{{ result.label }}</span>
              <span v-if="result.detail" class="ui-search__detail">{{ result.detail }}</span>
            </slot>
          </li>
        </ul>
        <p class="ui-search__state" :class="{ 'ui-search__state--hidden': !popup || results.length > 0 }" role="status">{{ message }}</p>
        <button v-if="popup && state.kind === 'error'" type="button" class="ui-search__retry" @mousedown.prevent @click="retry()">{{ text.retry }}</button>
        <div v-if="popup && $slots.credit" class="ui-search__credit"><slot name="credit" /></div>
      </div>
    </div>
  </div>
</template>
