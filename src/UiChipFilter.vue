<script setup lang="ts">
import "./chipFilter.css";
import { computed, ref, useId } from "vue";
import { usePartsText } from "./partsText";

export interface ChipFilterItem {
  id: string;
  label: string;
  /** The id of the group (tab) the chip belongs to. */
  group: string;
  /** A line shown under the chips while this chip is selected. */
  detail?: string;
}

/**
 * A group of chips that a row of tabs filters, with a line of detail for the chip that was tapped. The tabs are "All"
 * and one per group (WAI-ARIA tabs: Left, Right, Home and End move and select); the chips of the tab in view are toggle
 * buttons (`aria-pressed`): pressing one shows its `detail` in a polite live line, pressing it again clears the line.
 * `v-model` is the id of the selected chip (or `null`); changing the tab drops a selection that is no longer shown. Use
 * it for skills, tags or topics where the list is short and each entry has a sentence to say. Texts: `chipsAll`, `chipsTabs` of `provideUiText({ parts })`.
 */
const props = withDefaults(
  defineProps<{
    /** The accessible name of the whole filter. */
    label: string;
    groups: readonly { id: string; label: string }[];
    items: readonly ChipFilterItem[];
    allLabel?: string | undefined;
    /** The name of the tabs. */
    tabsLabel?: string | undefined;
  }>(),
  { allLabel: undefined, tabsLabel: undefined },
);
const text = usePartsText();
const selected = defineModel<string | null>({ default: null });

const uid = useId();
const ALL = "";
const tab = ref(ALL);
const tabs = computed(() => [{ id: ALL, label: props.allLabel ?? text.chipsAll }, ...props.groups]);
const shown = computed(() => (tab.value === ALL ? props.items : props.items.filter((item) => item.group === tab.value)));
const detail = computed(() => shown.value.find((item) => item.id === selected.value)?.detail ?? "");
const tabId = (id: string): string => `${uid}-tab-${id || "all"}`;
const panelId = `${uid}-panel`;
const buttons = ref<HTMLElement[]>([]);

function choose(id: string): void {
  tab.value = id;
  if (selected.value !== null && !shown.value.some((item) => item.id === selected.value)) selected.value = null;
}

function onTabKey(event: KeyboardEvent, position: number): void {
  const last = tabs.value.length - 1;
  const moves: Record<string, number> = {
    ArrowRight: position === last ? 0 : position + 1,
    ArrowLeft: position === 0 ? last : position - 1,
    Home: 0,
    End: last,
  };
  const to = moves[event.key];
  if (to === undefined) return;
  event.preventDefault();
  choose(tabs.value[to]?.id ?? ALL);
  buttons.value[to]?.focus();
}

function press(item: ChipFilterItem): void {
  selected.value = selected.value === item.id ? null : item.id;
}
</script>

<template>
  <div class="ui-chip-filter" role="group" :aria-label="label">
    <div class="ui-chip-filter__tabs" role="tablist" :aria-label="tabsLabel ?? text.chipsTabs">
      <button
        v-for="(entry, position) in tabs"
        :id="tabId(entry.id)"
        :key="entry.id"
        ref="buttons"
        type="button"
        role="tab"
        class="ui-chip-filter__tab"
        :aria-selected="entry.id === tab"
        :aria-controls="panelId"
        :tabindex="entry.id === tab ? 0 : -1"
        @click="choose(entry.id)"
        @keydown="onTabKey($event, position)"
      >
        {{ entry.label }}
      </button>
    </div>
    <div :id="panelId" class="ui-chip-filter__panel" role="tabpanel" :aria-labelledby="tabId(tab)">
      <ul class="ui-chip-filter__chips">
        <li v-for="item in shown" :key="item.id">
          <button
            type="button"
            class="ui-chip-filter__chip"
            :aria-pressed="item.id === selected"
            @click="press(item)"
          >
            {{ item.label }}
          </button>
        </li>
      </ul>
    </div>
    <p class="ui-chip-filter__detail" aria-live="polite">{{ detail }}</p>
  </div>
</template>
