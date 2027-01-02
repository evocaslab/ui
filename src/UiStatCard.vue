<script setup lang="ts">
import { computed } from "vue";

import "./shell/shell.css";
import { vSaid } from "./shell/announce";
import { useShellText } from "./shell/shellText";

/**
 * One figure on a dashboard: a label, a big value and an optional note under it (a period, a change). By default it
 * is a plain labelled group, so a screen reader hears "Open orders, 12, since Monday" in order. `attention` marks a
 * figure that needs a look (a thicker, bold border; the state is also text for assistive technology), `loading` shows
 * a placeholder for the value, `error` replaces it with the message. Slots: `icon` (beside the label), `caption`
 * (replaces `note`; chips, `UiSparkline`) and `default` (below the caption; chips) and `actions` (a footer row).
 * `valueTestid` sets a `data-testid` on the value. Customize with `--ui-stat-radius`.
 *
 * `variant="header"`: the `icon` slot is a tonal avatar and the label a title row above the value. The accent comes
 * from `--ui-stat-accent` (default: the text colour); `attention` switches it to `--ui-stat-attention-accent` (default
 * `--ui-error`), and an `error` message uses `--ui-stat-error-accent`. In forced colours the avatar gets a border.
 *
 * Interactive: `href` makes the whole card a link (`<a>`); a `click` listener or `pressed` makes it a button
 * (`<button type="button">`), and `pressed` adds `aria-pressed` for a card that filters a list (the active card gets
 * an inset border and a tint, not only a colour). The name is read from the content: label, value, note. In these
 * modes the `actions` slot is not rendered (a link or button inside another is invalid: put actions beside the card)
 * and `caption` and `default` must hold plain text only, no links or buttons. There is no `to`: for a router link,
 * pass the resolved URL as `href` and handle the click.
 */
const props = withDefaults(
  defineProps<{
    label: string;
    value?: string | number | undefined;
    note?: string | undefined;
    attention?: boolean;
    /** `header` draws the `icon` slot as a tonal avatar in a title row above the value; default is the plain card. */
    variant?: "default" | "header";
    loading?: boolean;
    error?: string | undefined;
    valueTestid?: string | undefined;
    /** Makes the card a link to this address. */
    href?: string | undefined;
    /** Makes the card a toggle button with `aria-pressed`; leave it out for a plain button or a group. */
    pressed?: boolean | undefined;
    /** A click listener (`@click`) makes the card a button. */
    onClick?: ((event: MouseEvent) => void) | undefined;
  }>(),
  { pressed: undefined },
);
const text = useShellText();

const mode = computed<"link" | "button" | "group">(() => {
  if (props.href !== undefined) return "link";
  return props.pressed !== undefined || props.onClick !== undefined ? "button" : "group";
});
const tag = computed(() => ({ link: "a", button: "button", group: "div" })[mode.value]);
const rootAttrs = computed(() => {
  if (mode.value === "link") return { href: props.href };
  if (mode.value === "button") return { type: "button", "aria-pressed": props.pressed === undefined ? undefined : String(props.pressed) };
  return { role: "group", "aria-label": props.label };
});

function onRootClick(event: MouseEvent): void {
  props.onClick?.(event);
}
</script>

<template>
  <component
    :is="tag"
    class="ui-stat"
    :class="{ 'ui-stat--header': variant === 'header', 'ui-stat--attention': attention === true, 'ui-stat--interactive': mode !== 'group', 'ui-stat--pressed': pressed === true }"
    v-bind="rootAttrs"
    :aria-busy="loading === true ? 'true' : undefined"
    @click="onRootClick"
  >
    <span class="ui-stat__head">
      <span v-if="$slots.icon" class="ui-stat__icon" aria-hidden="true"><slot name="icon" /></span>
      <span class="ui-stat__label" :aria-hidden="mode === 'group' ? 'true' : undefined">{{ label }}</span>
    </span>
    <span v-if="loading === true" class="ui-stat__value ui-stat__skeleton" v-said role="status" aria-live="off"><span class="ui-stat__sr">{{ text.working }}</span></span>
    <span v-else-if="error" class="ui-stat__error" role="alert">{{ error }}</span>
    <span v-else class="ui-stat__value" :data-testid="valueTestid">{{ value }}</span>
    <span v-if="attention === true" class="ui-stat__sr">{{ text.statAttention }}</span>
    <slot name="caption"><span v-if="note" class="ui-stat__note">{{ note }}</span></slot>
    <slot />
    <span v-if="mode === 'group' && $slots.actions" class="ui-stat__actions"><slot name="actions" /></span>
  </component>
</template>
