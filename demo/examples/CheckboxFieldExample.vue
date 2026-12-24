<script setup lang="ts">
import { ref } from "vue";

import { UiCheckboxField } from "@evocaslab/ui";

const notify = ref(true);
const digest = ref(false);
const accepted = ref(false);
const partial = ref(false);
const locked = ref(true);
</script>

<template>
  <div style="display: grid; gap: 0.75rem; max-width: 28rem">
    <UiCheckboxField
      v-model="notify"
      label="Email notifications"
      hint="Receive a message when a task is assigned to you."
      data-demo-state="checkbox-default"
    />
    <UiCheckboxField
      v-model="digest"
      variant="switch"
      label="Weekly summary"
      hint="Sent every Monday morning."
      data-demo-state="switch-default"
    />
    <UiCheckboxField
      v-model="partial"
      label="Select matching rows"
      :indeterminate="!partial"
      data-demo-state="checkbox-indeterminate"
    />
    <UiCheckboxField
      v-model="accepted"
      label="I accept the terms"
      :error="accepted ? undefined : 'Accept the terms to continue.'"
      data-demo-state="checkbox-error"
    />
    <UiCheckboxField
      v-model="locked"
      variant="switch"
      label="Audit logging"
      disabled
      hint="Managed by your workspace administrator."
      data-demo-state="switch-disabled"
    />
  </div>
</template>
