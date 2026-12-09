<script setup lang="ts">
import { ref } from "vue";

import { UiSecondFactorBanner, UiSignInMethodSwitch } from "@evocaslab/ui";
import type { SignInFactor } from "@evocaslab/ui";

const method = ref<SignInFactor>("totp");
const said = ref("");
</script>

<template>
  <UiSecondFactorBanner deadline="2026-12-31" @enrol="said = 'Open the account page.'" />
  <UiSecondFactorBanner must-enrol />
  <UiSignInMethodSwitch v-model="method" :methods="['passkey', 'totp', 'recovery']" />
  <p role="status">Chosen: {{ method }}. {{ said }}</p>
</template>
