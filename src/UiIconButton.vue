<script setup lang="ts">
import "./spacing.css";
import "./actions.css";
import { useUiIcons } from "./icons";
import UiTooltip from "./UiTooltip.vue";

/**
 * A button that shows only its icon, for an action repeated on every row of a list. `icon` is a meaning (`"delete"`) or an SVG
 * path (24 px viewBox). `name` is the accessible name (say which row: "Delete pattern 3"), `tip` the short words shown on hover and
 * focus in a `UiTooltip` (its description, so the name is not read twice); `placement` is the tooltip's, `end` by
 * default so in a stacked list the bubble never covers the next row's button. `variant="danger"` marks a destructive
 * action. The target is 44 px. Other attributes and listeners (`onClick`, `data-*`) go to the button itself.
 */
defineOptions({ inheritAttrs: false });
const resolve = useUiIcons();
withDefaults(
  defineProps<{
    icon: string;
    name: string;
    tip: string;
    variant?: "danger" | undefined;
    disabled?: boolean;
    placement?: "bottom" | "top" | "end";
    type?: "button" | "submit";
  }>(),
  { variant: undefined, disabled: false, placement: "end", type: "button" },
);
</script>

<template>
  <UiTooltip :text="tip" :placement="placement">
    <button v-bind="$attrs" :type="type" class="ui-action ui-action--icon" :class="variant === 'danger' ? 'ui-action--danger' : undefined" :disabled="disabled" :aria-label="name">
      <svg class="ui-action__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="resolve(icon, true)" /></svg>
    </button>
  </UiTooltip>
</template>
