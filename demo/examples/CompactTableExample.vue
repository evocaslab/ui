<script setup lang="ts">
import { reactive } from "vue";
import { UiMultiSelectField, UiNumberField, UiSelectField, UiTextField } from "@evocaslab/ui";

const rows = reactive([
  { id: 1, name: "Flour", unit: "g", count: 500 as number | null, tags: ["dry"] },
  { id: 2, name: "Milk", unit: "ml", count: 1000 as number | null, tags: ["cold"] },
]);
const units = [
  { value: "g", title: "g" },
  { value: "ml", title: "ml" },
];
const tags = [
  { value: "dry", title: "Dry" },
  { value: "cold", title: "Cold" },
];
</script>

<template>
  <!-- An editable table: compact fields, their labels hidden from sight because the column header names the cell. -->
  <div style="overflow-x: auto">
    <table data-demo-state="select-compact" style="width: 100%; min-width: 30rem; border-collapse: collapse; text-align: start">
      <caption style="text-align: start">Stock</caption>
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Unit</th>
          <th scope="col">Count</th>
          <th scope="col">Tags</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.id">
          <td><UiTextField v-model="row.name" :label="`Name, row ${row.id}`" density="compact" hide-label /></td>
          <td><UiSelectField v-model="row.unit" :label="`Unit, row ${row.id}`" :options="units" density="compact" hide-label /></td>
          <td><UiNumberField v-model="row.count" :label="`Count, row ${row.id}`" :min="0" :steppers="false" density="compact" hide-label /></td>
          <td><UiMultiSelectField v-model="row.tags" :label="`Tags, row ${row.id}`" :options="tags" density="compact" hide-label /></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
