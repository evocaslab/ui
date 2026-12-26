<script setup lang="ts">
import { UiDataTable } from "@evocaslab/ui";

interface Person {
  id: string;
  name: string;
}
const columns = [{ key: "name", label: "Name" }];
const nobody: Person[] = [];
</script>

<template>
  <!-- No rows: the header stays and the empty line says so (the `empty` slot replaces the line) -->
  <div data-demo-state="table-empty">
    <UiDataTable caption="Archived people" :columns="columns" :rows="nobody" :row-key="(person) => person.id" />
  </div>
</template>
