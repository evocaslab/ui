<script setup lang="ts">
import { computed, ref, watch } from "vue";

import type { HourCycle } from "./forms/timeFormat";
import UiDateField from "./UiDateField.vue";
import UiTextField from "./UiTextField.vue";
import UiTimeField from "./UiTimeField.vue";

/**
 * A wall-clock moment: date and time. The model is `YYYY-MM-DDTHH:MM`, `""` until both parts are set.
 * `hourCycle` (default `h23`) is the user's setting: the field is a date input plus a `UiTimeField` that shows 21:05
 * or 9:05 PM and parses typed text. `hourCycle="native"` keeps one browser `<input type="datetime-local">`, whose
 * 24h/AM-PM choice follows the browser locale. The label, hint, `error`/`errors` and theme variables are those of
 * `UiTextField`; `min`, `max`, `step`, `name`, `required` and `disabled` go to the native input only.
 */
const props = withDefaults(
  defineProps<{ label: string; hint?: string | undefined; error?: string | undefined; errors?: string[] | undefined; hourCycle?: HourCycle | "native" }>(),
  { hourCycle: "h23" },
);
const model = defineModel<string>({ default: "" });
const ICON = "M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2m0 16H5V10h14zm0-12H5V6h14z";

const day = ref(model.value.slice(0, 10));
const time = ref(model.value.slice(11, 16));
watch(model, (value) => {
  if (value === "") return; // a half-filled pair keeps what was typed
  day.value = value.slice(0, 10);
  time.value = value.slice(11, 16);
});
watch([day, time], () => {
  model.value = day.value !== "" && time.value !== "" ? `${day.value}T${time.value}` : "";
});
const split = computed(() => props.hourCycle !== "native");
</script>

<template>
  <UiTextField v-if="!split" v-model="model" type="datetime-local" :label="label" :hint="hint" :error="error" :errors="errors" :icon="ICON" />
  <div v-else class="ui-datetime">
    <UiDateField v-model="day" :label="label" :hint="hint" :error="error" :errors="errors" />
    <UiTimeField v-model="time" :label="`${label} (time)`" :hour-cycle="hourCycle" />
  </div>
</template>
