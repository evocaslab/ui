<script setup lang="ts">
import { computed, ref } from "vue";

import { UiTextField } from "@evocaslab/ui";

const title = ref("Weekly report");
const notes = ref("The second line shows that the field grows with its text.\nSo does a third.");
const reference = ref("");
const referenceError = computed(() => (reference.value.length > 0 && reference.value.length < 3 ? "Use at least 3 characters." : undefined));
</script>

<template>
  <form class="ui-reserve-errors" style="display: grid; gap: 1rem; max-width: 28rem" @submit.prevent>
    <UiTextField v-model="title" label="Title" maxlength="60" counter clearable />
    <UiTextField v-model="notes" label="Notes" multiline auto-grow :max-rows="8" :rows="2" icon="none" clearable />
    <UiTextField v-model="reference" label="Reference" :error="referenceError" />
    <button type="button" class="ui-btn">A button that must not move when the message appears</button>
  </form>
</template>
