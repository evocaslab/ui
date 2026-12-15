<script setup lang="ts">
import { ref } from "vue";
import { UiNumberField } from "@evocaslab/ui";

const guests = ref<number | null>(2);
const rate = ref<number | null>(1.5);
const temperature = ref<number | null>(-18);
const wrong = ref<number | null>(150);
const locked = ref<number | null>(3);
</script>

<template>
  <div style="display: grid; gap: 1rem; max-width: 20rem">
    <UiNumberField v-model="guests" label="Guests" :min="1" :max="12" :decimals="0" hint="A whole number from 1 to 12" />
    <UiNumberField v-model="rate" label="Rate" :step="0.1" :min="0" :decimals="2" separator="," />
    <UiNumberField v-model="temperature" label="Freezer, degrees" :min="-30" :max="0" variant="filled" />
    <UiNumberField v-model="wrong" data-demo-state="number-invalid" label="Percent" :max="100" />
    <UiNumberField v-model="locked" data-demo-state="number-disabled" label="Seats (locked)" disabled />
    <p role="status">{{ guests ?? "empty" }}, {{ rate ?? "empty" }}, {{ temperature ?? "empty" }}</p>
  </div>
</template>
