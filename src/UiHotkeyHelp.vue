<script setup lang="ts">
import "./hotkeyHelp.css";
import { nextTick, ref, watch } from "vue";
import { usePartsText } from "./partsText";

/**
 * A panel that lists the keys of a screen: a key (or keys) and what it does, with a close button. `v-model:open`
 * shows it; Esc inside it and the close button hide it, and focus moves to the close button on opening and back to
 * where it was on closing. The panel is positioned over its nearest positioned parent (give that parent
 * `position: relative`), so a deck or a page area can host it; it is hidden on paper. The page opens it with its own key
 * (conventionally ?). `UiSlideDeck` uses it for its key help. Texts: `keysTitle`, `keysClose` of `provideUiText({ parts })`.
 */
const props = withDefaults(
  defineProps<{
    /** Heading and accessible name of the panel. */
    title?: string | undefined;
    /** The rows: a key and what it does. */
    rows: readonly { keys: string; text: string }[];
    /** Name of the button that closes the panel. */
    closeLabel?: string | undefined;
  }>(),
  { title: undefined, closeLabel: undefined },
);
const text = usePartsText();
const open = defineModel<boolean>("open", { default: false });

const closeButton = ref<HTMLButtonElement | null>(null);
let origin: HTMLElement | null = null;

watch(open, async (isOpen) => {
  if (isOpen) {
    origin = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    await nextTick();
    closeButton.value?.focus();
  } else {
    origin?.focus();
    origin = null;
  }
});

function onKey(event: KeyboardEvent): void {
  if (event.key !== "Escape") return;
  event.preventDefault();
  event.stopPropagation();
  open.value = false;
}
</script>

<template>
  <div v-if="open" class="ui-hotkey-help" role="group" :aria-label="props.title ?? text.keysTitle" @keydown="onKey">
    <h2 class="ui-hotkey-help__title">{{ props.title ?? text.keysTitle }}</h2>
    <dl class="ui-hotkey-help__list">
      <template v-for="row in props.rows" :key="row.keys">
        <dt>{{ row.keys }}</dt>
        <dd>{{ row.text }}</dd>
      </template>
    </dl>
    <button ref="closeButton" type="button" class="ui-hotkey-help__close" @click="open = false">
      {{ props.closeLabel ?? text.keysClose }}
    </button>
  </div>
</template>
