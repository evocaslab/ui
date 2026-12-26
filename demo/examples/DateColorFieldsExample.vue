<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";

import { formatDate, formatDateTime, formatTime, parseTime, UiColorField, UiDateField, UiDateTimeField, UiTimeField, useNativeDialog } from "@evocaslab/ui";

const day = ref("2026-09-28");
const time = ref("09:30");
const moment = ref("");
const color = ref("#3D5A80");
const palette = [
  { color: "#3D5A80", name: "Blue" },
  { color: "#2E7D32", name: "Green" },
  { color: "#B3261E", name: "Red" },
  { color: "#6A4C93", name: "Purple" },
];
const dayError = computed(() => (day.value === "" ? "Pick a day." : undefined));

// The calendar opens in the top layer, so a dialog body with `overflow: hidden` does not cut it off.
const dayDialog = useNativeDialog(useTemplateRef<HTMLDialogElement>("day-dialog"));
</script>

<template>
  <form style="display: grid; gap: 1rem; max-width: 28rem" @submit.prevent>
    <UiDateField v-model="day" label="Day" min="2026-01-01" max="2026-12-31" hint="Between 1 Jan and 31 Dec 2026." :error="dayError" />
    <UiDateField v-model="day" label="Day, with a calendar" min="2026-01-01" max="2026-12-31" hint="The grid opens under the box." calendar locale="en-GB" />
    <UiTimeField v-model="time" label="Time" />
    <UiTimeField v-model="time" label="Time, 12-hour" hour-cycle="h12" />
    <UiDateTimeField v-model="moment" label="Starts at" />
    <UiTimeField data-demo-state="time-error" model-value="" label="Opening hour" error="Type a time, such as 9:30." />
    <UiDateField data-demo-state="date-disabled" model-value="2026-09-28" label="Contract signed on" disabled />
    <UiDateTimeField data-demo-state="datetime-disabled" model-value="2026-09-28T09:30" label="Archived at" disabled />
    <UiColorField v-model="color" :palette="palette" label="Label colour" />
    <p role="status">{{ day || "no day" }} {{ time }} {{ moment || "no moment" }} {{ color || "no colour" }}</p>
    <p>
      Formatted: {{ formatDate(day) }}, {{ formatTime(time, { hourCycle: "h12" }) }},
      {{ moment ? formatDateTime(moment) : "-" }}; parseTime("9:30 pm") = {{ parseTime("9:30 pm") }}
    </p>
    <button type="button" class="ui-btn" @click="dayDialog.show()">Pick a day in a dialog</button>
  </form>

  <dialog ref="day-dialog" aria-labelledby="date-dialog-title" class="demo-date-dialog">
    <h2 id="date-dialog-title">Day in a dialog</h2>
    <div class="demo-date-dialog__body">
      <UiDateField v-model="day" label="Day" calendar locale="en-GB" />
    </div>
    <form method="dialog">
      <button type="submit" class="ui-btn">Close</button>
    </form>
  </dialog>
</template>

<style scoped>
.demo-date-dialog {
  max-width: 24rem;
  background: Canvas;
  color: CanvasText;
  border: 1px solid;
  border-radius: 6px;
}

/* A body that clips its content, as a scrolling dialog body does. */
.demo-date-dialog__body {
  overflow: hidden;
  padding-block: 0.5rem;
}
</style>
