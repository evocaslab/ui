<script setup lang="ts">
import { ref } from "vue";
import { fromMilli, UiQuantityField } from "@evocaslab/ui";

const flour = ref<number | null>(250_000);
const flourInvalid = ref(false);
const eggs = ref<number | null>(null);
const sugar = ref<number | null>(100_000);
const salt = ref<number | null>(5_000);
const locked = ref<number | null>(2_000);
</script>

<template>
  <UiQuantityField data-demo-state="quantity-invalid" v-model="flour" v-model:invalid="flourInvalid" label="Flour" unit="g" hint="Steps of 50" />
  <p>{{ flourInvalid ? "Not a number: Save stays off" : flour === null ? "By eye" : `${fromMilli(flour, ",")} g` }}</p>
  <UiQuantityField data-demo-state="quantity-by-eye" v-model="eggs" label="Eggs" unit="pcs" separator="," />
  <p>{{ eggs === null ? "By eye" : `${fromMilli(eggs, ",")} pcs` }}</p>
  <!-- Two fields share one row and shrink with it: they stay inside a 360 px phone. -->
  <div style="display: flex; gap: 0.5rem; margin-block-end: 0.75rem">
    <UiQuantityField v-model="sugar" label="Sugar" unit="g" style="flex: 1" />
    <UiQuantityField v-model="salt" label="Salt" unit="g" style="flex: 1" />
  </div>
  <!-- A disabled field: the input and both buttons are off. -->
  <UiQuantityField data-demo-state="quantity-disabled" v-model="locked" label="Packs (locked)" unit="pcs" disabled style="margin-block-end: 0.75rem" />
  <!-- The filled look next to Vuetify fields: a long label is cut before the − and + buttons, never under them. -->
  <UiQuantityField v-model="eggs" label="Keep at least this many in the fridge" unit="pcs" variant="filled" />
</template>
