<script setup lang="ts">
import { UiHelpHint } from "@evocaslab/ui";
</script>

<template>
  <!-- Next to any label: the button is named "About Due date", the text is its description -->
  <p>
    <span>Due date</span>
    <UiHelpHint about="Due date" text="The day the task should be finished; overdue rows turn red." />
  </p>

  <!-- In a list definition, one `help` string per filter, quick filter, column or named sort renders the same hint:
       filters: [{ key: "status", label: "Status", kind: "select", help: "Only rows in this state.", options }]
       quickFilters: [{ key: "mine", label: "Mine", help: "Rows assigned to you.", filters: { owner: ["me"] } }]
       sorts: [{ key: "newest", label: "Newest first", help: "By creation time, newest on top." }] -->
</template>
