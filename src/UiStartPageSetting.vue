<script setup lang="ts">
import { ref, useId } from "vue";

import { decodeStartPage } from "./shell/startPage";
import type { StartPageChoice } from "./shell/startPage";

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
    errorText?: string;
    save?: (id: string) => void | Promise<void>;
    embedded?: boolean;
  }>(),
  { hint: "", errorText: "Could not save the start page." },
);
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
    <p v-if="failed" class="ui-startpage__error" role="alert" data-startpage-error>{{ errorText }}</p>
  </fieldset>
</template>

<style>
.ui-startpage { border: 1px solid color-mix(in srgb, currentColor 25%, transparent); border-radius: 0.5rem; padding: 0.75rem 1rem; margin: 0; display: grid; gap: 0.25rem; }
.ui-startpage__title { font-weight: 600; padding: 0 0.25rem; }
/* Embedded in an app's settings panel: no frame, and the legend stays for screen readers only. */
.ui-startpage--embedded { border: 0; padding: 0; }
.ui-startpage--embedded > .ui-startpage__title { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.ui-startpage__choice { display: flex; align-items: center; gap: 0.5rem; min-height: 2.5rem; cursor: pointer; }
.ui-startpage__choice[data-disabled="true"] { opacity: 0.6; cursor: not-allowed; }
.ui-startpage__choice input { width: 1.25rem; height: 1.25rem; margin: 0; }
/* The choice rings once on its label, not on the radio inside it. */
.ui-startpage__choice { border-radius: 0.375rem; }
.ui-startpage__choice:has(input:focus-visible) { outline: var(--focus-ring, 2px solid currentColor); outline-offset: var(--focus-offset, 2px); }
.ui-startpage__choice input:focus-visible { outline: none; }
.ui-startpage__icon { width: 1.25rem; height: 1.25rem; }
.ui-startpage__hint { margin: 0; font-size: 0.875rem; opacity: 0.8; }
.ui-startpage__error { margin: 0; font-size: 0.875rem; color: var(--ui-danger, #b3261e); }
@media (pointer: coarse) { .ui-startpage__choice { min-height: 2.75rem; } }
</style>
