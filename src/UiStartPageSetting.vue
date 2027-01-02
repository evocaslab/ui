<script setup lang="ts">
import { ref, useId } from "vue";

import { usePartsText } from "./partsText";
import { decodeStartPage } from "./shell/startPage";
import type { StartPageChoice } from "./shell/startPage";
import "./startPageSetting.css";

/**
 * The "Start page" personal setting: a titled card with a radio group of the pages the app can open after login and a
 * muted hint, bound with `v-model` (the choice `id`). Native radios: Tab reaches the group once, the arrow keys move
 * and select, Space or Enter selects; a choice with `disabled` stays visible and cannot be picked. `save` runs on each
 * pick (store the value per user on the server, not only in `localStorage`): while it runs the group is busy, and when
 * it throws the previous choice returns and `errorText` shows as an alert. Texts (`label`, `hint`, `errorText`) come
 * from the app's own i18n. Pair with `startPageTarget` for the routing contract (see src/shell/startPage.ts).
 * `embedded` drops the card's frame and padding and keeps the legend for assistive technology only, for a settings
 * panel that already shows its own heading.
 */
const props = withDefaults(
  defineProps<{
    choices: readonly StartPageChoice[];
    label: string;
    hint?: string;
    errorText?: string | undefined;
    save?: (id: string) => void | Promise<void>;
    embedded?: boolean;
  }>(),
  { hint: "", errorText: undefined },
);
const text = usePartsText();
const model = defineModel<string>({ required: true });
const uid = useId();
const busy = ref(false);
const failed = ref(false);

async function pick(id: string): Promise<void> {
  // A plain pick of the page that is already chosen keeps it (and its saved filters).
  if (busy.value || id === decodeStartPage(model.value)?.id) return;
  const previous = model.value;
  model.value = id;
  failed.value = false;
  if (props.save === undefined) return;
  busy.value = true;
  try {
    await props.save(id);
  } catch {
    model.value = previous;
    failed.value = true;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <fieldset class="ui-startpage" :class="{ 'ui-startpage--embedded': embedded }" :aria-busy="busy" :aria-describedby="hint === '' ? undefined : `${uid}-hint`">
    <legend class="ui-startpage__title">{{ label }}</legend>
    <label v-for="choice in choices" :key="choice.id" class="ui-startpage__choice" :data-disabled="choice.disabled === true">
      <input
        type="radio"
        :name="`${uid}-start`"
        :value="choice.id"
        :checked="decodeStartPage(model)?.id === choice.id"
        :disabled="choice.disabled === true"
        :data-choice="choice.id"
        @change="pick(choice.id)"
        @keydown.enter.prevent="pick(choice.id)"
      />
      <svg v-if="choice.icon" class="ui-startpage__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="choice.icon" fill="currentColor" /></svg>
      <span>{{ choice.label }}</span>
    </label>
    <p v-if="hint !== ''" :id="`${uid}-hint`" class="ui-startpage__hint">{{ hint }}</p>
    <p v-if="failed" class="ui-startpage__error" role="alert" data-startpage-error>{{ errorText ?? text.startFailed }}</p>
  </fieldset>
</template>
