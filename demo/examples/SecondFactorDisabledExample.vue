<script setup lang="ts">
import { ref } from "vue";

import { UiSignInMethodSwitch } from "@evocaslab/ui";
import type { SignInFactor } from "@evocaslab/ui";

const method = ref<SignInFactor>("totp");
</script>

<template>
  <!-- While a code is being checked the choice cannot change -->
  <div data-demo-state="factor-switch-disabled">
    <UiSignInMethodSwitch v-model="method" :methods="['totp', 'recovery']" legend="Second step, being checked" disabled />
  </div>
</template>
