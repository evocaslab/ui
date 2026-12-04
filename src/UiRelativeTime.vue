<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";

import "./shell/shell.css";
import "./tooltip.css";
import { dayOnlyDate, daysFromToday, isDayOnly, relativeTime, shortDate, useNow } from "./shell/relativeTime";

/**
 * "3 days ago" for the time of an event, in a real `<time datetime>`. The exact date and time are part of the accessible
 * name ("3 days ago, 2 Nov 2026, 10:15") and show in a bubble on hover, on keyboard focus and on a tap (touch), closed
 * by Escape, blur or leaving. A tap (touch has no hover) or Enter/Space toggles it too, and a tap outside closes it; a
 * click on the time never reaches a clickable parent such as a table row; the bubble is `aria-hidden` because the name already carries it.
 * Not for business dates (a report date): keep those absolute. `locale` defaults to the page language.
 * `absoluteAfterDays` (off by default) shows a short date ("12 Oct", with the year when it is another year) once the
 * value is further than that many days from now, in either direction; the text before and after stays in `aria-label`.
 * A day-only value (`YYYY-MM-DD`) is that calendar day in every time zone: it ages in whole days and its exact form is
 * the date alone. `empty` is the text for an empty or invalid value; without it nothing is rendered. `timeZone` (an IANA
 * name such as "Europe/Kyiv") is the zone of the exact date and time in the tooltip and the accessible name; without it
 * the viewer's own zone. A day-only value ignores it.
 */
const props = defineProps<{ value?: Date | string | number | null | undefined; locale?: string | undefined; absoluteAfterDays?: number | undefined; empty?: string | undefined; timeZone?: string | undefined }>();
const now = useNow();
const dayOnly = computed(() => props.value !== null && props.value !== undefined && isDayOnly(props.value));
const date = computed(() => (props.value === null || props.value === undefined || props.value === "" ? new Date(Number.NaN) : dayOnly.value ? dayOnlyDate(props.value as string) : new Date(props.value)));
const valid = computed(() => !Number.isNaN(date.value.getTime()));
const locale = computed(() => props.locale ?? (document.documentElement.lang || undefined));
const days = computed(() => (dayOnly.value ? Math.abs(daysFromToday(props.value as string, now.value)) : Math.abs(date.value.getTime() - now.value) / 86_400_000));
const absolute = computed(() => props.absoluteAfterDays !== undefined && days.value > props.absoluteAfterDays);
const exact = computed(() => {
  if (!valid.value) return "";
  if (dayOnly.value) return date.value.toLocaleDateString(locale.value, { dateStyle: "medium", timeZone: "UTC" });
  return date.value.toLocaleString(locale.value, { dateStyle: "medium", timeStyle: "medium", ...(props.timeZone === undefined ? {} : { timeZone: props.timeZone }) });
});
const relative = computed(() => {
  if (!valid.value) return "";
  if (absolute.value) return shortDate(dayOnly.value ? (props.value as string) : date.value, locale.value, now.value);
  if (!dayOnly.value) return relativeTime(date.value, locale.value, now.value);
  return new Intl.RelativeTimeFormat(locale.value, { numeric: "auto" }).format(daysFromToday(props.value as string, now.value), "day");
});
const datetime = computed(() => (valid.value ? (dayOnly.value ? (props.value as string) : date.value.toISOString()) : ""));
const label = computed(() => (relative.value === exact.value || (dayOnly.value && absolute.value) ? exact.value : `${relative.value}, ${exact.value}`));
const open = ref(false);
const root = ref<HTMLElement | null>(null);
let wasOpenOnTouch = false;
function close(): void {
  open.value = false;
  document.removeEventListener("pointerdown", onOutside, true);
}
// A tap outside closes the bubble that a tap opened (a phone has no mouseleave).
function onOutside(event: PointerEvent): void {
  if (event.target instanceof Node && root.value?.contains(event.target) === true) return;
  close();
}
function onPointerdown(event: PointerEvent): void {
  wasOpenOnTouch = event.pointerType !== "mouse" && open.value;
}
// A tap opens, a second tap closes; a mouse click only keeps the hover bubble. The click never reaches a clickable row.
function onClick(event: Event): void {
  event.stopPropagation();
  if (wasOpenOnTouch) close();
  else {
    open.value = true;
    document.addEventListener("pointerdown", onOutside, true);
  }
  wasOpenOnTouch = false;
}
// Enter and Space tap the time too; Escape closes an open bubble only, so a closed one never takes Escape from a parent dialog.
function onKeydown(event: KeyboardEvent): void {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    if (open.value) close();
    else onClick(event);
    return;
  }
  if (event.key !== "Escape" || !open.value) return;
  event.stopPropagation();
  close();
}
onBeforeUnmount(close);
</script>

<template>
  <span
    v-if="valid"
    ref="root"
    class="ui-tooltip ui-tooltip--bottom"
    @mouseenter="open = true"
    @mouseleave="open = false"
    @focusin="open = true"
    @focusout="close"
  >
    <time
      class="ui-time"
      tabindex="0"
      :datetime="datetime"
      :aria-label="label"
      :title="exact"
      @pointerdown="onPointerdown"
      @click="onClick"
      @keydown="onKeydown"
    >{{ relative }}</time>
    <span class="ui-tooltip__bubble" role="tooltip" aria-hidden="true" :hidden="!open">{{ exact }}</span>
  </span>
  <span v-else-if="empty !== undefined" class="ui-time ui-time--empty">{{ empty }}</span>
</template>
