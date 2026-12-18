<script setup lang="ts">
import { ref } from "vue";

import { UiNativeConfirmDialog } from "@evocaslab/ui";

// The confirmation without Vuetify: a native <dialog>. Bind it with v-model; `alt` holds a third answer.
const remove = ref(false);
const clash = ref(false);
const answer = ref("No question asked yet.");

function keepBoth(): void {
  clash.value = false;
  answer.value = "Kept both.";
}
</script>

<template>
  <button type="button" @click="remove = true">Native: delete (Cancel is focused)</button>
  <button type="button" @click="clash = true">Native: a third answer</button>
  <p aria-live="polite">{{ answer }}</p>
  <UiNativeConfirmDialog
    v-model="remove"
    title="Delete template?"
    message="The template cannot be restored."
    target="Weekly report"
    confirm-label="Delete"
    destructive
    @confirm="answer = 'Deleted.'"
    @cancel="answer = 'Kept.'"
  />
  <UiNativeConfirmDialog v-model="clash" title="The file already exists" confirm-label="Replace" warning @confirm="answer = 'Replaced.'" @cancel="answer = 'Nothing written.'">
    <template #alt><button type="button" class="ui-btn" @click="keepBoth">Keep both</button></template>
  </UiNativeConfirmDialog>
</template>
