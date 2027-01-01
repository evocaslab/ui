<script setup lang="ts">
import { ref } from "vue";

import { UiRunSteps, type RunStep } from "@evocaslab/ui";

const steps = ref<RunStep[]>([
  { id: "check", name: "Check the request", state: "done", seconds: 0.8, time: "2026-03-02T09:00:00Z", input: "12 returned books" },
  { id: "update", name: "Update the catalog", state: "done", seconds: 74, output: "12 records updated" },
  { id: "notify", name: "Notify the next readers", state: "failed", seconds: 3, cause: "The mail server did not answer.", retry: true },
  { id: "fine", name: "Charge late fees", state: "skipped", branch: "No book was late" },
  { id: "shelve", name: "Print shelving slips", state: "running", branch: "Books to shelve" },
  { id: "report", name: "Send the daily report", state: "waiting" },
  { id: "archive", name: "Archive the run", state: "unknown" },
]);

function retry(id: string): void {
  steps.value = steps.value.map((step) => (step.id === id ? { ...step, state: "running", cause: undefined, seconds: undefined } : step));
}
</script>

<template>
  <UiRunSteps :steps="steps" locale="en" @retry="retry" />
</template>
