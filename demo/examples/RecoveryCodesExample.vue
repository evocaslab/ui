<script setup lang="ts">
import { UiRecoveryCodes } from "@evocaslab/ui";

const codes = ["4f8k-29xa", "m3p1-77qz", "c9d2-0wte", "h6ny-b41r", "z8u5-kk3j", "q2v7-e9sd"];
</script>

<template>
  <p>Store these now: they are shown only once.</p>
  <UiRecoveryCodes :codes="codes" title="Example app recovery codes" />
</template>
