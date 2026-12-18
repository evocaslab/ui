<script setup lang="ts">
import { computed, nextTick, ref, useAttrs, useId } from "vue";

import "./forms/calendar.css";
import { addDays, addMonths, clampDay, firstDayOfWeek, fullDay, inRange, isDay, monthTitle, monthWeeks, today, weekdayNames, weekEnd, weekStart } from "./forms/calendar";
import { useFieldPopover } from "./forms/useFieldPopover";
import { useFieldState } from "./forms/useFieldRules";
import type { UiFieldRule } from "./forms/useFieldRules";
import { useShellText } from "./shell/shellText";
import UiTextField from "./UiTextField.vue";

defineOptions({ inheritAttrs: false });

/**
 * A calendar day. A native `<input type="date">`, so the browser's own picker, keyboard entry and locale format apply;
 * the label, hint, `error`/`errors` and theme variables are those of `UiTextField`. The model is the ISO day
 * `2026-09-28`, `""` when empty. `min`, `max`, `step`, `name`, `required` and `disabled` go to the input.
 * `calendar` adds a button at the end of the box that opens a month grid in a dialog (the APG date picker dialog):
 * arrows move by day, PageUp/PageDown by month (with Shift by year), Home/End to the week's start and end, Enter or
 * Space picks the day, Escape closes and returns focus to the button. Today and the chosen day are marked, days outside
 * `min`/`max` cannot be picked, and the week start and the month and day names come from `Intl` for `locale` (default:
 * `<html lang>`). The days of the months before and after fill the grid's edges, muted; a click on one shows its month.
 * Typing into the input keeps working. Texts: shell texts `calendarOpen`, `calendarPrevMonth`, `calendarNextMonth`,
 * `close` (Ukrainian: "Вибрати дату", "Попередній місяць", "Наступний місяць", "Закрити").
 * `rules`, `validateOn`, `density` and `hideLabel` work as on `UiTextField`; the exposed `validate()` and
 * `resetValidation()` do too.
 */
const props = withDefaults(
  defineProps<{
    label: string;
    hint?: string | undefined;
    error?: string | undefined;
    errors?: string[] | undefined;
    /** Rules over the ISO day, as on `UiTextField`. */
    rules?: readonly UiFieldRule<string>[] | undefined;
    validateOn?: string | undefined;
    density?: "default" | "compact";
    hideLabel?: boolean;
    /** Show the calendar button and its month grid (off by default: the native input stays the only picker). */
    calendar?: boolean;
    /** BCP 47 tag for the grid's names and week start; default `<html lang>`, else the browser's. */
    locale?: string | undefined;
  }>(),
  { hint: undefined, error: undefined, errors: undefined, rules: undefined, validateOn: undefined, density: "default", calendar: false, locale: undefined },
);
const model = defineModel<string>({ default: "" });
const ICON = "M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2m0 16H5V10h14zm0-12H5V6h14z";

const field = ref<InstanceType<typeof UiTextField> | null>(null);
defineExpose({
  validate: (): Promise<string[]> => field.value?.validate() ?? Promise.resolve([]),
  resetValidation: (): Promise<void> => field.value?.resetValidation() ?? Promise.resolve(),
});

const attrs = useAttrs();
const text = useShellText();
const id = `ui-datefield-${useId()}`;
const fieldAttrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs;
  return rest;
});
const attrText = (name: string): string | undefined => (typeof attrs[name] === "string" ? attrs[name] : undefined);
const min = computed(() => attrText("min"));
const max = computed(() => attrText("max"));
const state = useFieldState(attrs);
/** The calendar button is off while the field is disabled or read-only (the input itself follows the same flags in `UiTextField`). */
const disabled = computed(() => state.disabled.value || state.readonly.value);
const lang = computed(() => props.locale ?? (document.documentElement.lang || undefined));
const firstDay = computed(() => firstDayOfWeek(lang.value));
const names = computed(() => weekdayNames(lang.value, firstDay.value));

const open = ref(false);
const active = ref(today());
const todayDay = ref(today());
const opener = ref<HTMLButtonElement | null>(null);
const dialog = ref<HTMLElement | null>(null);
const weeks = computed(() => monthWeeks(active.value, firstDay.value, true));
const month = computed(() => active.value.slice(0, 7));
const title = computed(() => monthTitle(active.value, lang.value));
const prevDisabled = computed(() => min.value !== undefined && addDays(`${active.value.slice(0, 8)}01`, -1) < min.value);
const nextDisabled = computed(() => max.value !== undefined && addMonths(`${active.value.slice(0, 8)}01`, 1) > max.value);

function focusActive(): void {
  void nextTick(() => dialog.value?.querySelector<HTMLElement>(`[data-day="${active.value}"]`)?.focus());
}

const { popover, reveal } = useFieldPopover(open, dialog, {
  opener: () => opener.value,
  outside: () => {
    hide(false);
  },
});

function show(): void {
  todayDay.value = today();
  active.value = clampDay(isDay(model.value) ? model.value : todayDay.value, min.value, max.value);
  open.value = true;
  void nextTick(reveal);
  focusActive();
}

function hide(returnFocus: boolean): void {
  open.value = false;
  if (returnFocus) opener.value?.focus();
}

function pick(day: string): void {
  if (!inRange(day, min.value, max.value)) return;
  model.value = day;
  hide(true);
}

function shiftMonth(count: number): void {
  active.value = clampDay(addMonths(active.value, count), min.value, max.value);
}

function target(key: string, shift: boolean, rtl: boolean): string | null {
  const day = active.value;
  const forward = rtl ? -1 : 1;
  const moves: Record<string, () => string> = {
    ArrowRight: () => addDays(day, forward),
    ArrowLeft: () => addDays(day, -forward),
    ArrowDown: () => addDays(day, 7),
    ArrowUp: () => addDays(day, -7),
    PageDown: () => addMonths(day, shift ? 12 : 1),
    PageUp: () => addMonths(day, shift ? -12 : -1),
    Home: () => weekStart(day, firstDay.value),
    End: () => weekEnd(day, firstDay.value),
  };
  return key in moves ? (moves[key]?.() ?? null) : null;
}

function onGridKey(event: KeyboardEvent): void {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    pick(active.value);
    return;
  }
  const rtl = dialog.value !== null && getComputedStyle(dialog.value).direction === "rtl";
  const next = target(event.key, event.shiftKey, rtl);
  if (next === null) return;
  event.preventDefault();
  active.value = clampDay(next, min.value, max.value);
  focusActive();
}

/** A click picks a day of the month; one on a muted day of the month before or after goes to that month. */
function onGridClick(event: MouseEvent): void {
  const cell = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-day], [data-adjacent]") : null;
  const day = cell?.dataset.day;
  if (day !== undefined) pick(day);
  const other = cell?.dataset.adjacent;
  if (other === undefined) return;
  active.value = clampDay(other, min.value, max.value);
  focusActive();
}

/** Escape closes; Tab and Shift+Tab stay inside the dialog (it is modal). */
function onDialogKey(event: KeyboardEvent): void {
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    hide(true);
    return;
  }
  if (event.key !== "Tab" || dialog.value === null) return;
  const stops = [...dialog.value.querySelectorAll<HTMLElement>('button:not([disabled]), [tabindex="0"]')];
  const first = stops[0];
  const last = stops.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first?.focus();
  }
}
</script>

<template>
  <div class="ui-datefield" :class="attrs.class" :style="attrs.style as never">
    <UiTextField
      ref="field"
      v-model="model"
      type="date"
      v-bind="fieldAttrs"
      :class="{ 'ui-datefield--calendar': calendar }"
      :label="label"
      :hint="hint"
      :error="error"
      :errors="errors"
      :rules="rules"
      :validate-on="validateOn"
      :density="density"
      :hide-label="hideLabel"
      :icon="calendar ? 'none' : ICON"
    >
      <template v-if="calendar" #end>
        <button
          ref="opener"
          type="button"
          class="ui-field__toggle"
          :aria-label="text.calendarOpen"
          aria-haspopup="dialog"
          :aria-expanded="open ? 'true' : 'false'"
          :aria-controls="open ? id : undefined"
          :disabled="disabled"
          @click="open ? hide(false) : show()"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="ICON" /></svg>
        </button>
      </template>
    </UiTextField>
    <div v-if="open" :id="id" ref="dialog" class="ui-calendar" data-ui-field-popup :popover="popover" role="dialog" aria-modal="true" :aria-label="text.calendarOpen" @keydown="onDialogKey">
      <div class="ui-calendar__head">
        <button type="button" class="ui-calendar__nav" :aria-label="text.calendarPrevMonth" :disabled="prevDisabled" @click="shiftMonth(-1)">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15.41 16.59 10.83 12l4.58-4.59L14 6l-6 6 6 6z" /></svg>
        </button>
        <div :id="`${id}-title`" class="ui-calendar__title" aria-live="polite">{{ title }}</div>
        <button type="button" class="ui-calendar__nav" :aria-label="text.calendarNextMonth" :disabled="nextDisabled" @click="shiftMonth(1)">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8.59 16.59 13.17 12 8.59 7.41 10 6l6 6-6 6z" /></svg>
        </button>
      </div>
      <!-- The days take focus (roving tabindex), not the grid: their keys and clicks bubble to this wrapper. -->
      <div class="ui-calendar__body" @keydown="onGridKey" @click="onGridClick">
        <table class="ui-calendar__grid" role="grid" :aria-labelledby="`${id}-title`">
          <thead>
            <tr>
              <th v-for="name in names" :key="name.long" scope="col" :abbr="name.long">{{ name.short }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(week, row) in weeks" :key="week[0] ?? row">
              <template v-for="(day, index) in week" :key="day ?? `empty-${index}`">
                <td
                  v-if="day !== null && day.startsWith(month)"
                  class="ui-calendar__day"
                  :data-day="day"
                  :tabindex="day === active ? 0 : -1"
                  :aria-label="fullDay(day, lang)"
                  :aria-selected="day === model ? 'true' : undefined"
                  :aria-current="day === todayDay ? 'date' : undefined"
                  :aria-disabled="inRange(day, min, max) ? undefined : 'true'"
                >
                  {{ Number(day.slice(8)) }}
                </td>
                <!-- A day of the month before or after: muted, out of the tab order and hidden from screen readers (the
                     keys reach it by moving past the month's edge); a click goes to its month. -->
                <td v-else-if="day !== null" class="ui-calendar__day ui-calendar__day--adjacent" :data-adjacent="day" aria-hidden="true">
                  {{ Number(day.slice(8)) }}
                </td>
                <td v-else></td>
              </template>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="ui-calendar__foot">
        <button type="button" class="ui-calendar__close" @click="hide(true)">{{ text.close }}</button>
      </div>
    </div>
  </div>
</template>
