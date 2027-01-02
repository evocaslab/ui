<script setup lang="ts">
import { computed, inject, onBeforeUnmount, ref, useId, watch } from "vue";

import "./shell/shell.css";
import "./tooltip.css";
import { placeBubble, type BubbleSide } from "./shell/placeBubble";
import { dayOnlyDate, daysFromToday, isDayOnly, relativeTime, shortDate, toInstant, uiRelativeTimeDefaultsKey, useNow } from "./shell/relativeTime";

/**
 * "3 days ago" for the time of an event, in a real `<time datetime>`. The exact date and time are part of the accessible
 * name ("3 days ago, 2 Nov 2026, 10:15") and show in a bubble on hover, on keyboard focus and on a tap (touch) or
 * Enter/Space (a toggletip, `role="tooltip"`), closed by a second tap, Escape, a tap outside, blur or leaving. A tap
 * never reaches a clickable row around it. While the bubble is closed the exact time is also the native `title`.
 * Not for business dates (a report date): keep those absolute. `locale` defaults to the page language.
 * `absoluteAfterDays` (off by default) shows a short date ("12 Oct", with the year when it is another year) once the
 * value is further than that many days from now, in either direction; the text before and after stays in `aria-label`.
 * A day-only value (`YYYY-MM-DD`) is that calendar day in every time zone: it ages in whole days and its exact form is
 * the date alone. `empty` is the text for an empty or invalid value; without it nothing is rendered. `timeZone` (an IANA
 * name such as "Europe/Kyiv") is the zone of the exact date and time and of the short date; without it the viewer's own
 * zone. A day-only value ignores it. A date-time string without an offset is UTC, not local time. The bubble sits in the
 * top layer, so a clipping row or card never cuts it off, and flips above near the window's bottom edge. A plain click
 * prevents the default, so a tap inside a link shows the time instead of following it (Ctrl, Cmd or Shift click still
 * opens the link). Set `locale`, `timeZone`, `absoluteAfterDays` and `empty` once for the whole app with
 * `provide(uiRelativeTimeDefaultsKey, {...})`.
 */
const props = withDefaults(defineProps<{ value?: Date | string | number | null | undefined; locale?: string | undefined; absoluteAfterDays?: number | undefined; empty?: string | undefined; timeZone?: string | undefined; focusable?: boolean }>(), { focusable: true });
const now = useNow();
const dayOnly = computed(() => props.value !== null && props.value !== undefined && isDayOnly(props.value));
const date = computed(() => (props.value === null || props.value === undefined || props.value === "" ? new Date(Number.NaN) : dayOnly.value ? dayOnlyDate(props.value as string) : toInstant(props.value)));
const valid = computed(() => !Number.isNaN(date.value.getTime()));
const defaults = inject(uiRelativeTimeDefaultsKey, {});
const locale = computed(() => props.locale ?? defaults.locale ?? (document.documentElement.lang || undefined));
const timeZone = computed(() => props.timeZone ?? defaults.timeZone);
const absoluteAfterDays = computed(() => props.absoluteAfterDays ?? defaults.absoluteAfterDays);
const empty = computed(() => props.empty ?? defaults.empty);
const days = computed(() => (dayOnly.value ? Math.abs(daysFromToday(props.value as string, now.value)) : Math.abs(date.value.getTime() - now.value) / 86_400_000));
const absolute = computed(() => absoluteAfterDays.value !== undefined && days.value > absoluteAfterDays.value);
const exact = computed(() => {
  if (!valid.value) return "";
  if (dayOnly.value) return date.value.toLocaleDateString(locale.value, { dateStyle: "medium", timeZone: "UTC" });
  return date.value.toLocaleString(locale.value, { dateStyle: "medium", timeStyle: "medium", ...(timeZone.value === undefined ? {} : { timeZone: timeZone.value }) });
});
const relative = computed(() => {
  if (!valid.value) return "";
  if (absolute.value) return shortDate(dayOnly.value ? (props.value as string) : date.value, locale.value, { now: now.value, timeZone: timeZone.value });
  if (!dayOnly.value) return relativeTime(date.value, locale.value, now.value);
  return new Intl.RelativeTimeFormat(locale.value, { numeric: "auto" }).format(daysFromToday(props.value as string, now.value), "day");
});
const datetime = computed(() => (valid.value ? (dayOnly.value ? (props.value as string) : date.value.toISOString()) : ""));
const label = computed(() => (relative.value === exact.value || (dayOnly.value && absolute.value) ? exact.value : `${relative.value}, ${exact.value}`));
const open = ref(false);
// Pinned: opened by a tap, Enter or Space (the toggletip); hover and focus only show it. A second tap, Escape, a tap
// outside or leaving closes it.
const pinned = ref(false);
const root = ref<HTMLElement | null>(null);
const tipId = `ui-time-tip-${useId()}`;
const bubble = ref<HTMLElement | null>(null);
const side = ref<BubbleSide>("bottom");
function place(): void {
  if (root.value === null || bubble.value === null) return;
  side.value = placeBubble(root.value.querySelector("time") ?? root.value, bubble.value, "bottom");
}
function toggle(event: Event): void {
  event.stopPropagation();
  if (event instanceof MouseEvent) {
    // A modified click opens a surrounding link in a new tab or window: that stays the browser's.
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
  }
  open.value = !pinned.value;
  pinned.value = !pinned.value;
}
function close(): void {
  open.value = false;
  pinned.value = false;
}
// Escape closes an open bubble only, so a closed one never takes Escape from a parent dialog.
function onKeydown(event: KeyboardEvent): void {
  if (event.key === "Escape" && open.value) {
    event.stopPropagation();
    close();
  } else if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    toggle(event);
  }
}
function onOutside(event: Event): void {
  if (!(event.target instanceof Node) || !root.value?.contains(event.target)) close();
}
function listen(on: boolean): void {
  if (on) {
    document.addEventListener("pointerdown", onOutside, true);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
  } else {
    document.removeEventListener("pointerdown", onOutside, true);
    window.removeEventListener("scroll", place, true);
    window.removeEventListener("resize", place);
  }
}
// After the DOM update, so the bubble has its size; without the Popover API it stays a fixed-position bubble.
watch(
  open,
  (isOpen) => {
    listen(isOpen);
    const tip = bubble.value;
    if (tip === null || typeof tip.showPopover !== "function") {
      if (isOpen) place();
      return;
    }
    if (isOpen) {
      if (!tip.matches(":popover-open")) tip.showPopover();
      place();
    } else if (tip.matches(":popover-open")) tip.hidePopover();
  },
  { flush: "post" },
);
onBeforeUnmount(() => { listen(false); });
</script>

<template>
  <span
    v-if="valid"
    ref="root"
    class="ui-tooltip"
    :class="`ui-tooltip--${side}`"
    @mouseenter="open = true"
    @mouseleave="close"
    @focusin="open = true"
    @focusout="close"
  >
    <time
      class="ui-time"
      :tabindex="focusable === false ? undefined : 0"
      :datetime="datetime"
      :aria-label="label"
      :aria-describedby="open ? tipId : undefined"
      :title="open ? undefined : exact"
      @click="toggle"
      @keydown="onKeydown"
    >{{ relative }}</time>
    <span :id="tipId" ref="bubble" class="ui-tooltip__bubble ui-time__tip" role="tooltip" popover="manual" :hidden="!open">{{ exact }}</span>
  </span>
  <span v-else-if="empty !== undefined" class="ui-time ui-time--empty">{{ empty }}</span>
</template>
