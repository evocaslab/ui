<script setup lang="ts" generic="R">
import { useFocusWhenRemoved } from "./shell/keepFocus";
import "./lists/lists.css";
import { computed, ref, useId, useTemplateRef } from "vue";

import UiHelpHint from "./UiHelpHint.vue";
import { filterOptions, filterOptionsState, loadFilterOptions, optionsPending, reloadFilterOptions } from "./lists/filterOptions";
import { NONE_VALUE, type ListFilter } from "./lists/listDefinition";
import { userCause } from "./lists/userError";
import type { ActiveFilter } from "./lists/listQuery";
import { DEFAULT_DATE_PRESETS, resolveDateRange, todayIn } from "./lists/relativeDates";
import { describeDateRange, fmt, useListText } from "./lists/listText";
import type { List } from "./lists/useList";

/**
 * The shown filters of a list (`list.shownFilters`: all of them unless the user chose fewer) in one disclosure with a count badge, plus the active filters as removable chips and a
 * "clear all" button. Fields follow the filter kind: choice (checkboxes or radios), text, yes/no and date range
 * (relative presets or a custom From/To). A `facet` filter lists its options with counts, most first, and each click
 * cycles off, is, is not, off. A filter whose `options` is a loader fetches them when the panel first opens, showing a
 * loading line (`role="status"`, the field `aria-busy`), then the options, or the error with "Try again". `UiListToolbar` puts it in its find group; it also stands alone.
 * A filter with `help` gets an info button (`UiHelpHint`) by its label that shows the description.
 * `chips: false` leaves the chips to the caller. Escape closes the panel and focuses the Filters button; on a phone
 * (under 600 px) the panel opens as a bottom sheet with a Close button, and a tap beside it closes it.
 * Slots, each empty or native by default: `after-button` (controls that sit right after the Filters button, before the
 * chips), `button-icon` (before "Filters"), `clear-icon` (before "Clear all filters") and
 * `date-field` `{ label, value, set }` for each custom From/To field (`value` is the ISO day or "", `set` takes the typed value).
 */
const props = withDefaults(defineProps<{ list: List<R>; chips?: boolean }>(), { chips: true });
defineSlots<{
  "after-button"?: () => unknown;
  "button-icon"?: () => unknown;
  "clear-icon"?: () => unknown;
  "date-field"?: (props: { label: string; value: string; set: (value: string) => void }) => unknown;
}>();
const text = useListText();
// A filter with `help` names its group by the label alone (`aria-labelledby`), so the info button's name stays out of it.
const uid = useId();
// The shown filters (`list.shownFilters`): the user's choice in `UiListToolbar`'s "Shown filters", plus any holding a value.
const filters = computed(() => props.list.shownFilters.value);
const withoutSearch = computed(() => props.list.active.value.filter((chip) => chip.key !== "q"));
const count = computed(() => withoutSearch.value.length);

const CUSTOM = "custom";

function chosen(key: string): string[] {
  return props.list.query.filters[key] ?? [];
}
function toggleValue(key: string, value: string, on: boolean): void {
  props.list.setFilter(key, on ? [...chosen(key), value] : chosen(key).filter((v) => v !== value));
}
function excluded(key: string): string[] {
  return props.list.query.exclude?.[key] ?? [];
}
type FacetState = "off" | "is" | "not";
function facetState(filter: ListFilter, value: string): FacetState {
  if (chosen(filter.key).includes(value)) return "is";
  return excluded(filter.key).includes(value) ? "not" : "off";
}
/** off -> is -> is not -> off; a single-choice filter holds one "is" value. */
function cycleFacet(filter: ListFilter, value: string): void {
  const state = facetState(filter, value);
  const others = chosen(filter.key).filter((v) => v !== value);
  if (state === "off") props.list.setFilter(filter.key, filter.kind === "multi" ? [...others, value] : [value]);
  else if (state === "is") {
    props.list.setFilter(filter.key, others);
    props.list.setExclude(filter.key, [...excluded(filter.key), value]);
  } else props.list.setExclude(filter.key, excluded(filter.key).filter((v) => v !== value));
}
function countOf(filter: ListFilter, value: string): number | undefined {
  return props.list.facets.value[filter.key]?.[value];
}
/** Options with a count first, most rows first (ties keep their order); options without a count keep theirs. */
function optionsOf(filter: ListFilter): readonly { value: string; label: string }[] {
  const options = filterOptions(filter) ?? [];
  return filter.none === true ? [...options, { value: NONE_VALUE, label: text.filterNone }] : options;
}
function sortedOptions(filter: ListFilter): { value: string; label: string; count: number | undefined }[] {
  const options = optionsOf(filter).map((option) => ({ ...option, count: countOf(filter, option.value) }));
  const counted = options.filter((option) => option.count !== undefined).sort((a, b) => (b.count ?? 0) - (a.count ?? 0));
  return [...counted, ...options.filter((option) => option.count === undefined)];
}
/** Loaded options start loading when the panel first opens (each loader runs once; see `loadFilterOptions`). */
function onToggle(): void {
  if (pop.value?.open !== true) return;
  for (const filter of filters.value) void loadFilterOptions(filter);
}
/** The text of a failed options load: the error's user-facing cause, else the generic line. */
function optionsError(filter: ListFilter): string | undefined {
  const error: unknown = filterOptionsState(filter)?.error;
  if (error === undefined) return undefined;
  return userCause(error) || text.filterOptionsError;
}
function retryOptions(filter: ListFilter): void {
  void reloadFilterOptions(filter);
}
// A chip's ✕ and "Clear all" remove themselves: the focus goes to the next control.
const chipList = useTemplateRef<HTMLElement>("chipList");
useFocusWhenRemoved(() => props.list.active.value, () => chipList.value);
function removeChip(chip: ActiveFilter): void {
  if (chip.key === "q") props.list.query.q = "";
  else if (chip.not === true) props.list.setExclude(chip.key, []);
  else props.list.setFilter(chip.key, []);
}
function clearAll(): void {
  props.list.query.q = "";
  for (const chip of withoutSearch.value) {
    if (chip.not === true) props.list.setExclude(chip.key, []);
    else props.list.setFilter(chip.key, []);
  }
}
function presetsOf(key: string): readonly string[] {
  return filters.value.find((candidate) => candidate.key === key)?.presets ?? DEFAULT_DATE_PRESETS;
}
const hasDateFilter = computed(() => filters.value.some((filter) => filter.kind === "date-range"));
function dateChoice(key: string): string {
  const token = chosen(key)[0];
  if (token === undefined) return "";
  return presetsOf(key).includes(token) || !token.includes("..") ? token : CUSTOM;
}
function dateOptions(key: string): readonly string[] {
  const token = chosen(key)[0];
  const presets = presetsOf(key);
  // A token from a saved view or the URL that the menu does not offer stays visible, so the select never shows a wrong value.
  return token !== undefined && !token.includes("..") && !presets.includes(token) ? [...presets, token] : presets;
}
/** The words of a preset plus the days it means today, "Last week (2024-02-19 – 2024-02-25)"; a single day shows once. */
function presetLabel(token: string): string {
  const words = describeDateRange(token, text);
  const today = todayIn(props.list.definition.timeZone);
  const range = resolveDateRange(token, { today, weekStart: props.list.definition.weekStart ?? 1 });
  if (range === undefined || token.includes("..")) return words;
  return range.from === range.to ? `${words} (${range.from})` : `${words} (${range.from} – ${range.to})`;
}
/** A half of a custom range typed but not yet usable, by filter key; it belongs to the token it was typed over. */
const drafts = ref<Record<string, { over: string; parts: [string, string] }>>({});
function explicitPart(key: string, part: 0 | 1): string {
  const token = chosen(key)[0] ?? "";
  const draft = drafts.value[key];
  if (draft?.over === token) return draft.parts[part];
  return token.includes("..") ? (token.split("..")[part] ?? "") : "";
}
function valueOf(event: Event): string {
  return (event.target as HTMLInputElement).value; // reason: handlers are bound to inputs
}
function checkedOf(event: Event): boolean {
  return (event.target as HTMLInputElement).checked; // reason: handlers are bound to checkboxes
}
function pickDate(key: string, event: Event): void {
  const value = valueOf(event);
  if (value === "") props.list.setFilter(key, []);
  else if (value !== CUSTOM) props.list.setFilter(key, [value]);
  else {
    const today = todayIn(props.list.definition.timeZone);
    props.list.setFilter(key, [`${today}..${today}`]);
  }
}
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/u;
/** One side of a custom range; an incomplete, unparsable or reversed range is kept in the field until the other side fits. */
function setDatePart(key: string, part: 0 | 1, value: string): void {
  const from = part === 0 ? value : explicitPart(key, 0);
  const to = part === 1 ? value : explicitPart(key, 1);
  if (ISO_DAY.test(from) && ISO_DAY.test(to) && from <= to) {
    const { [key]: _done, ...rest } = drafts.value;
    drafts.value = rest;
    props.list.setFilter(key, [`${from}..${to}`]);
  } else drafts.value = { ...drafts.value, [key]: { over: chosen(key)[0] ?? "", parts: [from, to] } };
}
const DATE_PARTS = [0, 1] as const;
// On a phone the panel is a bottom sheet (lists.css): Close, Escape and a tap on the backdrop (the `<details>` itself,
// drawn behind the sheet) close it and return focus to the Filters button.
const pop = useTemplateRef<HTMLDetailsElement>("pop");
function close(): void {
  if (pop.value === null) return;
  pop.value.open = false;
  pop.value.querySelector("summary")?.focus();
}
function escape(event: KeyboardEvent): void {
  if (pop.value?.open !== true) return;
  event.preventDefault(); // handled: a list around it keeps its selection (Escape in layers)
  close();
}
function onBackdrop(event: MouseEvent): void {
  if (event.target === event.currentTarget && pop.value?.open === true) close();
}
function chipText(chip: ActiveFilter): string {
  const filter = filters.value.find((candidate) => candidate.key === chip.key);
  return filter?.kind === "date-range" ? chosen(chip.key).map((token) => describeDateRange(token, text)).join(", ") : chip.text;
}
</script>

<template>
  <div class="ui-filters">
    <details
      v-if="filters.length > 0"
      ref="pop"
      class="ui-list__pop ui-filters__pop"
      data-testid="filters-pop"
      @keydown.esc="escape"
      @click="onBackdrop"
      @toggle="onToggle"
    >
      <summary class="ui-list__btn" data-testid="filters-button">
        <slot name="button-icon" />{{ text.filters }}
        <template v-if="count > 0">
          <span class="ui-list__badge" data-testid="filters-badge" aria-hidden="true">{{ count }}</span>
          <span class="ui-list__sr">{{ fmt(text.filtersActive, { n: count }) }}</span>
        </template>
      </summary>
      <div class="ui-filters__panel" role="group" :aria-label="text.filtersTitle">
        <fieldset
          v-for="filter in filters"
          :key="filter.key"
          class="ui-filters__field"
          :aria-busy="optionsPending(filter) && optionsError(filter) === undefined ? 'true' : undefined"
          :aria-labelledby="filter.help ? `${uid}-${filter.key}` : undefined"
        >
          <legend v-if="filter.help">
            <span :id="`${uid}-${filter.key}`">{{ filter.label }}</span>
            <UiHelpHint :text="filter.help" :about="filter.label" />
          </legend>
          <legend v-else>{{ filter.label }}</legend>
          <div v-if="optionsPending(filter)" role="status" :data-testid="`filter-options-${filter.key}`">
            <template v-if="optionsError(filter) === undefined">{{ text.filterOptionsLoading }}</template>
            <template v-else>
              {{ optionsError(filter) }}
              <button type="button" class="ui-list__btn" :data-testid="`filter-options-retry-${filter.key}`" @click="retryOptions(filter)">{{ text.retry }}</button>
            </template>
          </div>
          <input
            v-if="filter.kind === 'text'"
            type="text"
            :aria-label="filter.label"
            :value="chosen(filter.key)[0] ?? ''"
            @input="list.setFilter(filter.key, valueOf($event) === '' ? [] : [valueOf($event)])"
          />
          <label v-else-if="filter.kind === 'bool'">
            <input type="checkbox" :checked="chosen(filter.key).length > 0" @change="list.setFilter(filter.key, checkedOf($event) ? ['1'] : [])" />
            {{ filter.label }}
          </label>
          <template v-else-if="filter.kind === 'date-range'">
            <select :aria-label="filter.label" :value="dateChoice(filter.key)" @change="pickDate(filter.key, $event)">
              <option value="">{{ text.dateAny }}</option>
              <option v-for="token in dateOptions(filter.key)" :key="token" :value="token">{{ presetLabel(token) }}</option>
              <option :value="CUSTOM">{{ text.dateCustom }}</option>
            </select>
            <template v-if="dateChoice(filter.key) === CUSTOM">
              <template v-for="part in DATE_PARTS" :key="part">
                <slot
                  name="date-field"
                  :label="part === 0 ? text.dateFrom : text.dateTo"
                  :value="explicitPart(filter.key, part)"
                  :set="(value: string) => setDatePart(filter.key, part, value)"
                >
                  <label>{{ part === 0 ? text.dateFrom : text.dateTo }} <input type="date" :value="explicitPart(filter.key, part)" @change="setDatePart(filter.key, part, valueOf($event))" /></label>
                </slot>
              </template>
            </template>
          </template>
          <template v-else-if="filter.facet === true">
            <button
              v-for="option in sortedOptions(filter)"
              :key="option.value"
              type="button"
              class="ui-filters__facet"
              :data-state="facetState(filter, option.value)"
              :data-testid="`facet-${filter.key}-${option.value}`"
              @click="cycleFacet(filter, option.value)"
            >
              <span aria-hidden="true">{{ { off: "☐", is: "☑", not: "⊘" }[facetState(filter, option.value)] }}</span>
              {{ option.label }}<template v-if="option.count !== undefined"> ({{ option.count }})</template>
              <span v-if="facetState(filter, option.value) !== 'off'" class="ui-list__sr">
                , {{ facetState(filter, option.value) === "is" ? text.facetIs : text.facetIsNot }}
              </span>
            </button>
          </template>
          <template v-else>
            <label v-for="option in optionsOf(filter)" :key="option.value">
              <input
                :type="filter.kind === 'multi' ? 'checkbox' : 'radio'"
                :name="`${list.definition.id}-${filter.key}`"
                :checked="chosen(filter.key).includes(option.value)"
                @change="filter.kind === 'multi' ? toggleValue(filter.key, option.value, checkedOf($event)) : list.setFilter(filter.key, [option.value])"
              />
              {{ option.label }}
            </label>
          </template>
        </fieldset>
        <p v-if="hasDateFilter" class="ui-filters__hint" data-testid="date-hint">{{ text.dateIncludesToday }}</p>
        <button type="button" class="ui-list__btn ui-filters__close" data-testid="filters-close" @click="close()">{{ text.close }}</button>
      </div>
    </details>

    <slot name="after-button" />

    <ul v-if="chips && list.active.value.length > 0" ref="chipList" class="ui-list__chips" :aria-label="text.filters">
      <li v-for="chip in list.active.value" :key="chip.key + (chip.not === true ? '!' : '')" class="ui-list__chip" :class="{ 'ui-list__chip--not': chip.not === true }">
        {{ chip.label }}: {{ chipText(chip) }}
        <button
          type="button"
          :aria-label="fmt(text.clearFilter, { filters: chip.label })"
          :title="fmt(text.clearFilter, { filters: chip.label })"
          @click="removeChip(chip)"
        >
          ✕
        </button>
      </li>
      <li class="ui-list__chips-clear">
        <button type="button" class="ui-list__btn" data-testid="filters-clear" @click="clearAll"><slot name="clear-icon" />{{ text.clearAll }}</button>
      </li>
    </ul>
  </div>
</template>
