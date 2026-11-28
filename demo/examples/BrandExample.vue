<script setup lang="ts">
import { ref } from "vue";

import { UiBrand } from "@evocaslab/ui";

const collapsed = ref(false);
const busy = ref(false);
const env = ref(true);
</script>

<template>
  <label><input v-model="collapsed" type="checkbox" /> icon rail (collapsed)</label>
  <label><input v-model="busy" type="checkbox" /> busy</label>
  <label><input v-model="env" type="checkbox" /> environment badge</label>
  <UiBrand name="Lab App" :env="env ? 'staging' : undefined" :collapsed="collapsed" :busy="busy">
    <template #logo>
      <!-- The app's own logo goes here; this stand-in is a plain SVG. -->
      <svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="8" fill="currentColor" /></svg>
    </template>
  </UiBrand>
</template>
