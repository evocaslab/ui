<script setup lang="ts">
import { computed, ref, useAttrs, useId, useTemplateRef, watch } from "vue";

import "./forms/fields.css";
import "./forms/templateField.css";
import { givenMessages, type UiFieldProps } from "./forms/fieldProps";
import { TEMPLATE_FIELD_TEXT } from "./forms/templateFieldText";
import type { TemplateFieldText } from "./forms/templateFieldText";
import { useFieldRules, useFieldState } from "./forms/useFieldRules";
import { fmt } from "./lists/listText";
import type { TemplateCheck, TemplateFieldInfo } from "./template/types";

defineOptions({ inheritAttrs: false });

/**
 * A text area for a template a person writes: a list of the app's placeholders that puts one at the cursor (by click or
 * keyboard, with a search), a live preview and the mistakes in words, each moving the cursor to its place. The field
 * knows no engine: the app gives `result` (what `check` of `@evocaslab/ui/template` says) and `preview` (its own
 * rendering). While the template has a mistake, or `preview` is `undefined`, the last good preview stays, marked as old.
 * A placeholder goes in as `{{ name }}`; pass `insertion` (`insertionFor` of the same entry) so that the field of a
 * list's item (`items[].name`) brings its loop with it. Undo keeps working after an insert. Words are English;
 * `text` overrides them (`TEMPLATE_FIELD_TEXT_UK` is ready). The `actions` slot is for ready templates and layout
 * buttons; `after` goes under the preview. Other attributes (`name`, `required`, `disabled`, `readonly`, …) go to the
 * text area; a disabled or read-only field inserts nothing. `error`, `errors`, `invalid`, `rules` and `validateOn` work
 * as on `UiTextField`; a template with a mistake also holds back a `UiPageForm`. `validate()` and `resetValidation()`
 * are exposed.
 */
const props = withDefaults(
  defineProps<UiFieldProps<string> & {
    fields: readonly TemplateFieldInfo[];
    result?: TemplateCheck | undefined;
    preview?: string | undefined;
    insertion?: ((template: string, at: number, name: string) => string) | undefined;
    text?: Partial<TemplateFieldText> | undefined;
    rows?: number;
  }>(),
  { result: undefined, preview: undefined, insertion: undefined, text: undefined, rows: 8, rules: undefined, validateOn: undefined },
);
const model = defineModel<string>({ default: "" });

const attrs = useAttrs();
const state = useFieldState(attrs);
const generated = `ui-template-${useId()}`;
const id = typeof attrs.id === "string" ? attrs.id : generated;
const words = computed<TemplateFieldText>(() => ({ ...TEMPLATE_FIELD_TEXT, ...props.text }));
const area = useTemplateRef<HTMLTextAreaElement>("area");

interface Problem {
  text: string;
  index: number;
}

const problems = computed<Problem[]>(() => {
  const { at, mistakes, unknown, unknownMeant } = words.value;
  const say = (line: number, column: number, message: string): string => fmt(at, { line, column, message });
  const wrong = (props.result?.mistakes ?? []).map((found) => ({ index: found.index, text: say(found.line, found.column, fmt(mistakes[found.key], { name: found.name })) }));
  const missing = (props.result?.unknown ?? []).map((found) => {
    const message = found.meant === undefined ? fmt(unknown, { name: found.written }) : fmt(unknownMeant, { name: found.written, meant: found.meant });
    return { index: found.index, text: say(found.line, found.column, message) };
  });
  return [...wrong, ...missing].sort((a, b) => a.index - b.index);
});
const broken = computed(() => (props.result?.mistakes.length ?? 0) > 0);

const checked = useFieldRules(model, () => props.rules, {
  id,
  external: () => givenMessages(props),
  blocking: () => (broken.value ? problems.value.map((problem) => problem.text) : []),
  reset: () => {
    model.value = "";
  },
  validateOn: () => props.validateOn,
  register: props.rules !== undefined,
});
defineExpose({ validate: checked.validate, resetValidation: checked.resetValidation });
const messages = checked.messages;
const isInvalid = computed(() => props.invalid || checked.invalid.value || problems.value.length > 0);
const locked = computed(() => state.disabled.value || state.readonly.value);
const describedBy = computed(() => {
  const own = typeof attrs["aria-describedby"] === "string" ? attrs["aria-describedby"] : "";
  const ids = [props.hint ? `${id}-hint` : "", messages.value.length > 0 ? `${id}-error` : "", problems.value.length > 0 ? `${id}-problems` : "", own].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
});
const areaAttrs = computed(() => {
  const { class: _class, style: _style, ...own } = attrs;
  return state.apply(own);
});

const lastGood = ref<string>();
watch(
  [() => props.preview, broken],
  ([preview, wrong]) => {
    if (preview !== undefined && !wrong) lastGood.value = preview;
  },
  { immediate: true },
);
const stale = computed(() => lastGood.value !== undefined && (broken.value || props.preview === undefined));

const search = ref("");
const shown = computed(() => {
  const wanted = search.value.trim().toLowerCase();
  const used = new Set(props.result?.used);
  const empty = new Set(props.result?.empty);
  return props.fields
    .filter((field) => `${field.title} ${field.name}`.toLowerCase().includes(wanted))
    .map((field) => ({
      ...field,
      now: ["string", "number", "boolean"].includes(typeof field.value) ? String(field.value) : "",
      used: used.has(field.name),
      empty: empty.has(field.name),
    }));
});

/** Writes at the selection. The browser's own insert keeps undo; without it the text is set directly. */
function write(box: HTMLTextAreaElement, added: string): void {
  box.focus();
  if (typeof document.execCommand === "function" && document.execCommand("insertText", false, added)) return;
  box.setRangeText(added, box.selectionStart, box.selectionEnd, "end");
  model.value = box.value;
}

function insert(name: string): void {
  const box = area.value;
  if (box === null || locked.value) return;
  const { selectionStart: start, selectionEnd: end, value } = box;
  const rest = value.slice(0, start) + value.slice(end);
  write(box, props.insertion?.(rest, start, name) ?? `{{ ${name} }}`);
}

function insertFirst(event: KeyboardEvent): void {
  // Enter that ends a word of an input method (Japanese, Chinese) belongs to the search text.
  if (event.isComposing) return;
  event.preventDefault();
  const first = shown.value[0];
  if (first !== undefined) insert(first.name);
}

function goTo(index: number): void {
  area.value?.focus();
  area.value?.setSelectionRange(index, index);
}
</script>

<template>
  <div class="ui-template" :class="attrs.class" :style="attrs.style as never" @focusout="checked.onFocusout">
    <div class="ui-field" :class="{ 'ui-field--invalid': isInvalid }">
      <label :for="id" class="ui-field__label" :data-required="state.mark.value">{{ label }}</label>
      <div class="ui-field__box">
        <textarea
          :id="id"
          ref="area"
          v-model="model"
          class="ui-field__input ui-field__input--multiline ui-template__area"
          :rows="rows"
          spellcheck="false"
          v-bind="areaAttrs"
          :aria-invalid="isInvalid ? 'true' : undefined"
          :aria-describedby="describedBy"
        ></textarea>
      </div>
      <p v-if="hint" :id="`${id}-hint`" class="ui-field__hint">{{ hint }}</p>
      <div v-if="messages.length > 0" :id="`${id}-error`" class="ui-field__errors">
        <p v-for="message in messages" :key="message" class="ui-field__error">{{ message }}</p>
      </div>
    </div>

    <p class="ui-field__sr" role="status">{{ problems.length > 0 ? fmt(words.problems, { n: problems.length }) : "" }}</p>
    <ul v-if="problems.length > 0" :id="`${id}-problems`" class="ui-template__problems">
      <li v-for="problem in problems" :key="`${problem.index} ${problem.text}`">
        <button type="button" class="ui-template__problem" @click="goTo(problem.index)">{{ problem.text }}</button>
      </li>
    </ul>

    <slot name="actions" />

    <div class="ui-template__fields" role="group" :aria-labelledby="`${id}-fields`">
      <span :id="`${id}-fields`" class="ui-field__label">{{ words.fields }}</span>
      <label :for="`${id}-search`" class="ui-field__sr">{{ words.search }}</label>
      <input
        :id="`${id}-search`"
        v-model="search"
        type="search"
        class="ui-template__search"
        :placeholder="words.search"
        autocomplete="off"
        @keydown.enter="insertFirst"
      />
      <ul v-if="shown.length > 0" class="ui-template__list">
        <li v-for="field in shown" :key="field.name">
          <button type="button" class="ui-template__item" :data-field="field.name" :disabled="locked" @click="insert(field.name)">
            <span class="ui-template__title">{{ field.title }}</span>
            <code class="ui-template__name">{{ field.name }}</code>
            <span v-if="field.now" class="ui-template__value">{{ field.now }}</span>
            <span v-if="field.used" class="ui-template__state">{{ words.used }}</span>
            <span v-if="field.empty" class="ui-template__state ui-template__state--empty">{{ words.empty }}</span>
          </button>
        </li>
      </ul>
      <p v-else class="ui-template__note">{{ words.noMatch }}</p>
    </div>

    <div class="ui-template__preview">
      <span :id="`${id}-preview`" class="ui-field__label">{{ words.preview }}</span>
      <p v-if="stale" class="ui-template__stale" role="status">{{ words.stale }}</p>
      <pre
        v-if="lastGood !== undefined"
        class="ui-template__result"
        :class="{ 'ui-template__result--stale': stale }"
        tabindex="0"
        role="region"
        :aria-labelledby="`${id}-preview`"
      >{{ lastGood }}</pre>
      <p v-else class="ui-template__note">{{ words.noPreview }}</p>
      <slot name="after" />
    </div>
  </div>
</template>
