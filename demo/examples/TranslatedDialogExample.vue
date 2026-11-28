<script setup lang="ts">
import { provide, ref } from "vue";
import { DialogTitle, MovableDialog, uiDialogConfigKey } from "@evocaslab/ui";

const open = ref(false);

// Partial: anything left out keeps its English default. Icons can be swapped the same way (`icons`).
provide(uiDialogConfigKey, {
  text: { close: "Закрити", expand: "На весь екран", expandTip: "Повний екран", restore: "Звичайний розмір" },
  storagePrefix: "demo.translated.",
});
</script>

<template>
  <button type="button" @click="open = true">Translated dialog</button>
  <MovableDialog v-model="open" name="demo-translated" max-width="520">
    <v-card>
      <DialogTitle :on-close="() => (open = false)">Заголовок</DialogTitle>
      <v-card-text>The close and full-screen buttons have Ukrainian labels.</v-card-text>
    </v-card>
  </MovableDialog>
</template>
