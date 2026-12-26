<script setup lang="ts">
import { computed, ref, useSlots, useTemplateRef } from "vue";

import "./spacing.css";
import "./actions.css";
import { useUiIcons } from "./icons";
import { useFocusAfterBusy } from "./shell/keepFocus";

/**
 * A button with an optional icon (a meaning such as `"save"`, or an SVG path) and a text label (the default slot). It is busy, shows a spinner and
 * cannot be clicked again while the promise that `onClick` returns is pending, or while `busy` says so (a form's submit
 * button): a double click never starts the work twice. When the work ends, the button has the focus again if it had it
 * before (unless the user moved on). A label wider than the screen wraps. `variant` is `primary` (the theme accent fill) or `danger`.
 * `hint` names the key that does the same (`Esc`) and sets `aria-keyshortcuts`. `focus()` is exposed. Other attributes
 * go to the button.
 */
const props = withDefaults(
  defineProps<{
    icon?: string | undefined;
    type?: "button" | "submit";
    variant?: "primary" | "danger" | undefined;
    disabled?: boolean;
    busy?: boolean;
    hint?: "Esc" | undefined;
    onClick?: ((event: MouseEvent) => unknown) | undefined;
  }>(),
  { icon: undefined, type: "button", variant: undefined, disabled: false, busy: false, hint: undefined, onClick: undefined },
);

const resolve = useUiIcons();
const slots = useSlots();
const path = computed(() => resolve(props.icon, slots.default === undefined));
const pending = ref(false);
const working = computed(() => pending.value || props.busy);
const button = useTemplateRef<HTMLButtonElement>("button");
useFocusAfterBusy(() => button.value, () => working.value);

async function click(event: MouseEvent): Promise<void> {
  if (pending.value) return;
  const result = props.onClick?.(event);
  if (!(result instanceof Promise)) return;
  pending.value = true;
  try {
    await result;
  } finally {
    pending.value = false;
  }
}

defineExpose({ focus: () => button.value?.focus() });
</script>

<template>
  <button
    ref="button"
    :type="type"
    class="ui-action"
    :class="variant === undefined ? undefined : `ui-action--${variant}`"
    :disabled="disabled || working"
    :aria-busy="working || undefined"
    :aria-keyshortcuts="hint === 'Esc' ? 'Escape' : undefined"
    @click="click"
  >
    <span v-if="working" class="ui-action__spinner" aria-hidden="true" />
    <svg v-else-if="path !== ''" class="ui-action__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="path" /></svg>
    <span class="ui-action__text"><slot /></span>
    <kbd v-if="hint !== undefined" class="ui-action__key" aria-hidden="true">{{ hint }}</kbd>
  </button>
</template>
