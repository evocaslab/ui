<script setup lang="ts">
import { computed, ref, useAttrs, useTemplateRef } from "vue";

import "./forms/entity.css";
import type { UiSelectOption } from "./forms/select";
import { useFieldState } from "./forms/useFieldRules";
import { fmt } from "./lists/listText";
import { useFocusAfterRemoval } from "./shell/keepFocus";
import { useShellText } from "./shell/shellText";
import UiComboboxField from "./UiComboboxField.vue";

defineOptions({ inheritAttrs: false });

/**
 * The tags of one thing: a chip per tag with its remove button, and a `UiComboboxField` over the `suggestions` not yet
 * chosen. With `create`, typed text that is no tag yet is offered as a new one (the app learns it from the model). Enter
 * takes the marked choice; tags that differ only in case are one. Other attributes (`disabled`, `readonly`,
 * `maxlength`, …) go to the combobox; `label` replaces "Tags".
 */
const props = withDefaults(
  defineProps<{ suggestions?: readonly string[]; create?: boolean; label?: string | undefined; hint?: string | undefined; error?: string | undefined }>(),
  { suggestions: () => [], label: undefined, hint: undefined, error: undefined },
);
const model = defineModel<string[]>({ default: () => [] });
const attrs = useAttrs();
const text = useShellText();
const state = useFieldState(attrs);
const locked = computed(() => state.disabled.value || state.readonly.value);

/** Marks the "Create" option; no tag holds this character. */
const NEW = "\u0000";
const fold = (value: string): string => value.trim().toLocaleLowerCase();

function search(query: string): Promise<UiSelectOption<string>[]> {
  const typed = query.trim();
  const needle = fold(typed);
  const taken = new Set(model.value.map(fold));
  const found = props.suggestions.filter((tag) => !taken.has(fold(tag)) && fold(tag).includes(needle)).map((tag) => ({ value: tag, title: tag }));
  const known = [...props.suggestions, ...model.value].some((tag) => fold(tag) === needle);
  if (props.create && typed !== "" && !known) found.push({ value: NEW + typed, title: fmt(text.tagCreate, { n: typed }) });
  return Promise.resolve(found);
}

const status = ref("");
function add(value: string | undefined): void {
  const tag = value?.replace(NEW, "") ?? "";
  if (tag === "" || model.value.some((one) => fold(one) === fold(tag))) return;
  model.value = [...model.value, tag];
  status.value = fmt(text.tagAdded, { n: tag });
}
function remove(tag: string): void {
  model.value = model.value.filter((one) => one !== tag);
  status.value = fmt(text.tagRemoved, { n: tag });
}

const root = useTemplateRef<HTMLDivElement>("root");
const list = useTemplateRef<HTMLUListElement>("list");
useFocusAfterRemoval(
  () => model.value,
  () => list.value,
  () => root.value?.querySelector("input"),
);
</script>

<template>
  <div ref="root" class="ui-tags">
    <ul v-if="model.length > 0" ref="list" class="ui-tags__list" :aria-label="label ?? text.tagsLabel">
      <li v-for="tag in model" :key="tag" class="ui-tags__chip">
        <span>{{ tag }}</span>
        <button type="button" :disabled="locked" :aria-label="fmt(text.tagRemove, { n: tag })" @click="remove(tag)">
          <span aria-hidden="true">×</span>
        </button>
      </li>
    </ul>
    <UiComboboxField v-bind="attrs" model-value="" :label="label ?? text.tagsLabel" :search="search" :search-delay="0" :hint="hint" :error="error" icon="none" @update:model-value="add" />
    <span class="ui-field__sr" role="status">{{ status }}</span>
  </div>
</template>
