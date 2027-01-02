<script setup lang="ts">
import "./activity/activity.css";
import { ICON_BUSY, ICON_CHECK, ICON_DOT, ICON_ERROR, ICON_WARNING } from "./activity/icons";
import type { StatusBarItem, StatusTone } from "./activity/statusBar";
import { usePartsText } from "./partsText";

/**
 * A row of "label: value" items that says what the app is doing (Connection: online, Sync: retrying in 5 s), each with
 * a tone icon (busy spins unless reduced motion is asked for; ok, warning, error and neutral have different shapes). It
 * wraps on a narrow screen, and a long value wraps too (`overflow-wrap: anywhere`, never cut with an ellipsis) and is
 * also kept whole in its title.
 * Two visually hidden live regions exist from the first render: `role=status` reads `announcement` politely and
 * `role=alert` reads `alert` at once, so change those props to speak. The `end` slot holds actions (an "Activity (2
 * errors)" button that opens `UiActivityLog`). Where it sits is up to the app: for a bar pinned to the bottom put it in a
 * wrapper with `position: sticky; bottom: 0` (or the last row of a grid layout).
 */
const props = withDefaults(
  defineProps<{
    items: readonly StatusBarItem[];
    announcement?: string | undefined;
    alert?: string | undefined;
    label?: string | undefined;
  }>(),
  { announcement: "", alert: "", label: undefined },
);
const text = usePartsText();

const TONE_ICON: Record<StatusTone, string> = { neutral: ICON_DOT, busy: ICON_BUSY, ok: ICON_CHECK, warning: ICON_WARNING, error: ICON_ERROR };
const toneOf = (item: StatusBarItem): StatusTone => item.tone ?? "neutral";
</script>

<template>
  <div class="ui-status-bar" role="region" :aria-label="props.label ?? text.status">
    <ul class="ui-status-bar__items">
      <li
        v-for="item in items"
        :key="item.id"
        class="ui-status-bar__item"
        :class="`ui-status-bar__item--${toneOf(item)}`"
        :data-tone="toneOf(item)"
        :title="`${item.label}: ${item.value}`"
      >
        <svg class="ui-status-bar__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="TONE_ICON[toneOf(item)]" /></svg>
        <span class="ui-status-bar__label">{{ `${item.label}: ` }}</span>
        <span class="ui-status-bar__value">{{ item.value }}</span>
      </li>
    </ul>
    <div v-if="$slots.end" class="ui-status-bar__end"><slot name="end" /></div>
    <div class="ui-activity__sr" role="status">{{ props.announcement }}</div>
    <div class="ui-activity__sr" role="alert">{{ props.alert }}</div>
  </div>
</template>
