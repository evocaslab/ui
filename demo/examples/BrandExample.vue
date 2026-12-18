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
  <p>An own wordmark in the <code>name</code> slot, and an own busy mark: <code>:loader="false"</code> only sets <code>aria-busy</code>.</p>
  <UiBrand name="Lab App" :collapsed="collapsed" :busy="busy" :loader="false">
    <template #logo>
      <svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="currentColor" /></svg>
    </template>
    <template #name><span style="font-family: serif; letter-spacing: 0.15em">LAB APP</span></template>
  </UiBrand>
  <p>A wide logo that already spells the name: <code>wordmark</code> shows the logo only.</p>
  <UiBrand name="Lab App" wordmark :collapsed="collapsed" :busy="busy">
    <template #logo>
      <svg viewBox="0 0 160 40">
        <rect x="2" y="2" width="156" height="36" rx="8" fill="none" stroke="currentColor" stroke-width="3" />
        <path d="M16 20h128" stroke="currentColor" stroke-width="8" stroke-dasharray="20 10" />
      </svg>
    </template>
  </UiBrand>
</template>
