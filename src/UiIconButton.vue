<script setup lang="ts">
import { useTemplateRef } from "vue";

import "./spacing.css";
import "./actions.css";
import { useUiIcons } from "./icons";
import { useBusySaid } from "./shell/announce";
import { holdPress } from "./shell/keepFocus";
import UiTooltip from "./UiTooltip.vue";

/**
 * A button that shows only its icon, for an action repeated on every row of a list. `icon` is a meaning (`"delete"`) or an SVG
 * path (24 px viewBox). `name` is the accessible name (say which row: "Delete pattern 3"), `tip` the short words shown on hover and
 * focus in a `UiTooltip` (its description, so the name is not read twice); `placement` is the tooltip's, `end` by
 * default so in a stacked list the bubble never covers the next row's button. `variant="danger"` marks a destructive
 * action. `busy` shows a spinner and ignores presses while the button keeps its name and the focus; a screen reader hears "Delete pattern 3: Working…". The target is 44 px. Other attributes and listeners (`onClick`, `data-*`) go to the button itself.
 */
defineOptions({ inheritAttrs: false });
const resolve = useUiIcons();
const props = withDefaults(
  defineProps<{
    icon: string;
    name: string;
    tip: string;
    variant?: "danger" | undefined;
    disabled?: boolean;
    busy?: boolean;
    placement?: "bottom" | "top" | "end";
    type?: "button" | "submit";
  }>(),
  { placement: "end", type: "button" },
);

const button = useTemplateRef<HTMLButtonElement>("button");
useBusySaid(() => button.value, () => props.busy);

/** In the capture phase, so the app's own listener on the button does not run. */
function hold(event: Event): void {
  if (props.busy) holdPress(event);
}
</script>

<template>
  <UiTooltip :text="tip" :placement="placement">
    <button ref="button" v-bind="$attrs" :type="type" class="ui-action ui-action--icon" :class="variant === 'danger' ? 'ui-action--danger' : undefined" :disabled="disabled" :aria-label="name" :aria-busy="busy || undefined" :aria-disabled="busy || undefined" @click.capture="hold">
      <span v-if="busy" class="ui-action__spinner" aria-hidden="true" />
      <svg v-else class="ui-action__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="resolve(icon, true)" /></svg>
    </button>
  </UiTooltip>
</template>
