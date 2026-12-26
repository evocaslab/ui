<script setup lang="ts">
import { UiCollapsible, UiCollapsibleGroup } from "@evocaslab/ui";
</script>

<template>
  <!-- One list: one frame, a line between the rows; several may stay open -->
  <UiCollapsibleGroup>
    <UiCollapsible :heading-level="3"><template #title>Notifications</template>Choose what you hear about.</UiCollapsible>
    <!-- Other content is a row too and gets the same padding -->
    <div>
      <label><input type="checkbox" /> Open in the side panel</label>
    </div>
    <UiCollapsible :heading-level="3" :model-value="true">
      <template #title>Storage</template>
      <label>Folder <input class="demo-input" name="folder" style="box-sizing: border-box; width: 100%" /></label>
    </UiCollapsible>
    <UiCollapsible :heading-level="3">
      <template #title>A long title that needs two lines on a narrow screen keeps its mark on the middle of the row</template>
      The mark is centred on the row, whatever its height.
    </UiCollapsible>
  </UiCollapsibleGroup>
</template>
