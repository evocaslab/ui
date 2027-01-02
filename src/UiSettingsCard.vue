<script setup lang="ts">
import { held, useFocusWhenRemoved } from "./shell/keepFocus";
import { computed, useId, useTemplateRef } from "vue";

import "./pages/settingsCard.css";
import { usePageText } from "./pages/pageText";

/**
 * One card of a settings page and the page's one saving rule (see `UiPageSettings`). `mode="auto"` (the default) has no
 * Save button: the app saves when a value changes and sets `status` to `saving`, then `saved` (a visible "Saved" line, with an
 * "Undo" button when `undoable`; Undo emits `undo`) or `error`. `mode="explicit"` is for a card that needs a secret
 * (a password, an email change): a `<form autocomplete="off">` with one Save button that emits `save`, so the browser
 * does not fill the fields and a stray click saves nothing. A card is one mode or the other, never both, and the card
 * draws a Save button in explicit mode only. The title is an h3 that labels the card; a `description` is read with it.
 * `icon` (an MDI path) is drawn before the title, hidden from screen readers; give one to each card of a page with four
 * or more sections. `wide` spans both columns of the two-column layout (above 1000 px). Slots: default (the fields). Texts come from
 * `uiPageConfigKey`.
 *
 * Use instead of: a hand-built card with its own Save button and "Saved" line on a settings page.
 * Never combine with: the `dirty` bar of `UiPageSettings` on the same page (one saving rule per page), or `mode="auto"` with a Save button of your own.
 */
const props = withDefaults(
  defineProps<{
    title: string;
    description?: string | undefined;
    mode?: "auto" | "explicit";
    status?: "idle" | "saving" | "saved" | "error";
    error?: string | undefined;
    undoable?: boolean;
    wide?: boolean;
    icon?: string | undefined;
  }>(),
  { description: undefined, mode: "auto", status: "idle", error: undefined, undoable: false, wide: false, icon: undefined },
);
const emit = defineEmits<{ save: []; undo: [] }>();
const foot = useTemplateRef<HTMLElement>("foot");
// "Undo" goes away with the saved status.
useFocusWhenRemoved(() => props.status, () => foot.value);
const text = usePageText();
const base = useId();
const explicit = computed(() => props.mode === "explicit");
const statusText = computed(() => (props.status === "saving" ? text.saving : props.status === "saved" ? text.saved : ""));
</script>

<template>
  <component
    :is="explicit ? 'form' : 'div'"
    :role="explicit ? undefined : 'group'"
    :aria-labelledby="`${base}-h`"
    :autocomplete="explicit ? 'off' : undefined"
    :novalidate="explicit ? true : undefined"
    class="ui-settings-card"
    :class="{ 'ui-settings-card--wide': wide, 'ui-settings-card--explicit': explicit }"
    @submit.prevent="explicit ? emit('save') : undefined"
  >
    <h3 :id="`${base}-h`" class="ui-settings-card__title">
      <svg v-if="icon" class="ui-settings-card__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="icon" fill="currentColor" /></svg>{{ title }}
    </h3>
    <p v-if="description !== undefined" :id="`${base}-d`" class="ui-settings-card__note">{{ description }}</p>
    <div class="ui-settings-card__body"><slot /></div>
    <div ref="foot" class="ui-settings-card__foot">
      <button v-if="explicit" type="submit" class="ui-settings-card__save" v-bind="held(status === 'saving')">{{ text.save }}</button>
      <p class="ui-settings-card__status" role="status">{{ statusText }}</p>
      <button v-if="!explicit && undoable && status === 'saved'" type="button" class="ui-settings-card__undo" @click="emit('undo')">{{ text.undo }}</button>
      <p v-if="status === 'error' && error !== undefined" class="ui-settings-card__error" role="alert">{{ error }}</p>
    </div>
  </component>
</template>
