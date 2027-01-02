<script setup lang="ts">
import { computed, useTemplateRef, watch } from "vue";
import { RouterLink, type RouteLocationRaw } from "vue-router";

import "./lists/lists.css";
import "./shell/shell.css";
import { fmt, useListText } from "./lists/listText";
import type { ListWidget } from "./lists/useListWidget";
import { logTechnical, userCause } from "./lists/userError";
import { useFilterNote, useWidgetPage, useWidgetTimes } from "./lists/widgetView";
import { useAnnouncer } from "./shell/announce";
import { useFocusAfterChange } from "./shell/keepFocus";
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
 * and `caption` and `default` must hold plain text only, no links or buttons. Without `list` there is no `to`: for a
 * router link, pass the resolved URL as `href` and handle the click.
 *
 * A count of a list: give it the view a `UiListWidget` takes (`:list` from `useListWidget`, `top: 0` asks only for the
 * count) and the figure is the total of that query, with the active filters named under it, so `value`, `loading` and
 * `error` are not used. With `:to` (the full page's route) the whole card is a router link that opens the page with the
 * same filter and sort. When a load or a refresh failed the card is a group instead, with the message or the time of the
 * figure, Retry (the list's `refresh`) and the link beside it.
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
    /** The list whose total is the figure: the view a `UiListWidget` takes, from `useListWidget`. */
    list?: ListWidget | undefined;
    /** With `list`: the route of the full page, which the card links to with the same filter and sort. */
    to?: RouteLocationRaw | undefined;
  }>(),
  { pressed: undefined },
);
const text = useShellText();
const listText = useListText();

const page = useWidgetPage(() => props.list, () => props.to);
const filters = useFilterNote(() => props.list?.active.value ?? []);
const { outdated } = useWidgetTimes(() => props.list);
// The figure: the list's when there is one, else the props.
const busy = computed(() => (props.list === undefined ? props.loading === true : props.list.status.value === "loading"));
const figure = computed(() => (props.list === undefined ? props.value : props.list.total.value));
const failure = computed(() => {
  if (props.list === undefined) return props.error ?? "";
  if (props.list.status.value !== "error") return "";
  const cause = userCause(props.list.error.value);
  return cause === "" ? listText.error : fmt(listText.errorCause, { error: cause });
});
watch(
  () => (props.list?.status.value === "error" ? props.list.error.value : null),
  (error) => logTechnical(error, "list count could not be loaded"),
  { immediate: true },
);
// Retry is a button, which a link cannot hold: a card with a problem is a group.
const problem = computed(() => props.list?.status.value === "error" || props.list?.stale.value === true);

const mode = computed<"route" | "link" | "button" | "group">(() => {
  if (problem.value) return "group";
  if (page.value !== undefined) return "route";
  if (props.href !== undefined) return "link";
  return props.pressed !== undefined || props.onClick !== undefined ? "button" : "group";
});
const tag = computed(() => ({ route: RouterLink, link: "a", button: "button", group: "div" })[mode.value]);
const rootAttrs = computed(() => {
  if (mode.value === "route") return { to: page.value };
  if (mode.value === "link") return { href: props.href };
  if (mode.value === "button") return { type: "button", "aria-pressed": props.pressed === undefined ? undefined : String(props.pressed) };
  return { role: "group", "aria-label": props.label };
});

// The card changes its element when a problem starts or ends: the focus that was on it, or on Retry, stays on the card.
const root = useTemplateRef<HTMLElement | { $el: HTMLElement }>("root");
function element(): HTMLElement | undefined {
  const shown = root.value;
  if (shown === null) return undefined;
  return "$el" in shown ? shown.$el : shown;
}
useFocusAfterChange(problem, element, () => {
  const card = element();
  if (card !== undefined && mode.value === "group") card.tabIndex = -1;
  return card;
});
const announce = useAnnouncer(element);
watch(outdated, (words) => {
  announce(words);
});

function retry(): void {
  void props.list?.refresh();
}

function onRootClick(event: MouseEvent): void {
  props.onClick?.(event);
}
</script>

<template>
  <component
    :is="tag"
    ref="root"
    class="ui-stat"
    :class="{ 'ui-stat--header': variant === 'header', 'ui-stat--attention': attention === true, 'ui-stat--interactive': mode !== 'group', 'ui-stat--pressed': pressed === true }"
    v-bind="rootAttrs"
    :aria-busy="busy ? 'true' : undefined"
    @click="onRootClick"
  >
    <span class="ui-stat__head">
      <span v-if="$slots.icon" class="ui-stat__icon" aria-hidden="true"><slot name="icon" /></span>
      <span class="ui-stat__label" :aria-hidden="mode === 'group' ? 'true' : undefined">{{ label }}</span>
    </span>
    <span v-if="busy" class="ui-stat__value ui-stat__skeleton" role="status"><span class="ui-stat__sr">{{ text.working }}</span></span>
    <span v-else-if="failure !== ''" class="ui-stat__error" role="alert">{{ failure }}</span>
    <span v-else class="ui-stat__value" :data-testid="valueTestid">{{ figure }}</span>
    <span v-if="attention === true" class="ui-stat__sr">{{ text.statAttention }}</span>
    <slot name="caption"><span v-if="note" class="ui-stat__note">{{ note }}</span></slot>
    <span v-if="filters !== ''" class="ui-stat__note" data-stat-filters>{{ filters }}</span>
    <span v-if="outdated !== ''" class="ui-stat__outdated">{{ outdated }}</span>
    <slot />
    <span v-if="mode === 'group' && (problem || $slots.actions)" class="ui-stat__actions">
      <template v-if="problem && list !== undefined">
        <button type="button" class="ui-list__btn" @click="retry">{{ list.refreshing.value ? listText.refreshing : listText.retry }}</button>
        <RouterLink v-if="page !== undefined" :to="page" class="ui-stat__all" :aria-label="`${listText.widgetViewList}, ${label}`">{{ listText.widgetViewList }}</RouterLink>
      </template>
      <slot name="actions" />
    </span>
  </component>
</template>
