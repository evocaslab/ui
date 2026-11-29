<script setup lang="ts">
import "./pinToggle.css";
import UiTooltip from "./UiTooltip.vue";

/**
 * The pin button of a page, a saved view or anything else a user can keep one click away (see `usePins`). It only
 * shows state and emits `toggle`; the owner saves. `label` is the button's name and already says the action and the
 * target ("Pin Orders: board", "Unpin Orders: board"); `pinned` sets `aria-pressed` and fills the icon. When the pins
 * are `full` and this one is not pinned, the button stays focusable but is `aria-disabled`, ignores clicks and says
 * `fullText` in its tooltip (a disabled button gets no focus or hover, so its reason could never be read). `busy`
 * marks it `aria-busy` while the store writes. Texts come from the app's own i18n.
 */
const props = defineProps<{
  label: string;
  pinned: boolean;
  full?: boolean;
  /** Why no pin can be added, shown in the tooltip while `full` ("You can keep up to 5 pins"). */
  fullText?: string;
  busy?: boolean;
}>();
const emit = defineEmits<{ toggle: [] }>();

const blocked = (): boolean => props.full === true && !props.pinned;

function onClick(): void {
  if (blocked() || props.busy === true) return;
  emit("toggle");
}
</script>

<template>
  <UiTooltip :text="blocked() && fullText ? fullText : label">
    <button
      type="button"
      class="ui-pin-toggle"
      :aria-label="label"
      :aria-pressed="pinned"
      :aria-disabled="blocked() ? 'true' : undefined"
      :aria-busy="busy ? 'true' : undefined"
      @click="onClick"
    >
      <svg class="ui-pin-toggle__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path
          :fill="pinned ? 'currentColor' : 'none'"
          stroke="currentColor"
          stroke-width="2"
          stroke-linejoin="round"
          d="M9 3h6l-1 6 4 4v2h-5v6l-1 1-1-1v-6H6v-2l4-4z"
        />
      </svg>
    </button>
  </UiTooltip>
</template>
