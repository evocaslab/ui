<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";

import { UiTextField } from "@evocaslab/ui";

const title = ref("Weekly report");
const handle = ref("alex-team");
const handleChecked = ref(true);
let handleTimer: ReturnType<typeof setTimeout> | undefined;
function onHandleInput(value: string): void {
  handleChecked.value = false;
  clearTimeout(handleTimer);
  if (value.length >= 3) {
    handleTimer = setTimeout(() => {
      if (handle.value === value) handleChecked.value = true;
    }, 300);
  }
}
onBeforeUnmount(() => clearTimeout(handleTimer));
const notes = ref("The second line shows that the field grows with its text.\nSo does a third.");
const reference = ref("");
const referenceError = computed(() => (reference.value.length > 0 && reference.value.length < 3 ? "Use at least 3 characters." : undefined));
</script>

<template>
  <form class="ui-reserve-errors" style="display: grid; gap: 1rem; max-width: 28rem" @submit.prevent>
    <UiTextField v-model="title" label="Title" maxlength="60" counter clearable />
    <UiTextField v-model="handle" label="Handle (checked by server)" kind="username" :checked="handleChecked" checked-text="Available" hint="Edit to see the check mark clear and return after a check." @update:model-value="onHandleInput" />
    <UiTextField v-model="notes" label="Notes" multiline auto-grow :max-rows="8" :rows="2" icon="none" clearable />
    <UiTextField v-model="reference" label="Reference" :error="referenceError" />
    <button type="button" class="ui-btn">A button that must not move when the message appears</button>
  </form>
</template>
