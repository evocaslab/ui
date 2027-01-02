<script setup lang="ts">
import { computed, ref, useId, useTemplateRef, watch } from "vue";

import "./forms/fields.css";
import "./forms/templateField.css";
import { TEMPLATE_FIELD_TEXT } from "./forms/templateFieldText";
import type { TemplateFieldText } from "./forms/templateFieldText";
import { fmt } from "./lists/listText";
import type { TemplateCheck, TemplateFieldInfo } from "./template/types";

/**
 * A text area for a template a person writes: a list of the app's placeholders that puts one at the cursor (by click or
 * keyboard, with a search), a live preview and the mistakes in words, each moving the cursor to its place. The field
 * knows no engine: the app gives `result` (what `check` of `@evocaslab/ui/template` says) and `preview` (its own
 * rendering). While the template has a mistake, or `preview` is `undefined`, the last good preview stays, marked as old.
 * A placeholder goes in as `{{ name }}`; pass `insertion` (`insertionFor` of the same entry) so that the field of a
 * list's item (`items[].name`) brings its loop with it. Undo keeps working after an insert. Words are English;
 * `text` overrides them (`TEMPLATE_FIELD_TEXT_UK` is ready). The `actions` slot is for ready templates and layout
 * buttons; `after` goes under the preview.
 */
const props = withDefaults(
  defineProps<{
    label: string;
    fields: readonly TemplateFieldInfo[];
    result?: TemplateCheck | undefined;
    preview?: string | undefined;
    hint?: string | undefined;
    insertion?: ((template: string, at: number, name: string) => string) | undefined;
    text?: Partial<TemplateFieldText> | undefined;
    rows?: number;
  }>(),
  { result: undefined, preview: undefined, hint: undefined, insertion: undefined, text: undefined, rows: 8 },
);
const model = defineModel<string>({ default: "" });

const id = `ui-template-${useId()}`;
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
  if (box === null) return;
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
  <div class="ui-template">
    <div class="ui-field" :class="{ 'ui-field--invalid': problems.length > 0 }">
      <label :for="id" class="ui-field__label">{{ label }}</label>
      <div class="ui-field__box">
        <textarea
          :id="id"
          ref="area"
          v-model="model"
          class="ui-field__input ui-field__input--multiline ui-template__area"
          :rows="rows"
          spellcheck="false"
          :aria-invalid="problems.length > 0 ? 'true' : undefined"
          :aria-describedby="[hint ? `${id}-hint` : '', problems.length > 0 ? `${id}-problems` : ''].join(' ').trim() || undefined"
        ></textarea>
      </div>
      <p v-if="hint" :id="`${id}-hint`" class="ui-field__hint">{{ hint }}</p>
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
          <button type="button" class="ui-template__item" :data-field="field.name" @click="insert(field.name)">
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
