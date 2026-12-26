<script setup lang="ts">
import { provide, ref } from "vue";
import { DialogTitle, MovableDialog, uiDialogConfigKey } from "@evocaslab/ui";

const basic = ref(false);
const rich = ref(false);
const small = ref(false);

// An app provides this once at the root (`app.provide`); here it is only for this subtree.
provide(uiDialogConfigKey, { storagePrefix: "demo.dialog." });
</script>

<template>
  <button type="button" @click="basic = true">Basic</button>
  <button type="button" data-demo-state="dialog-unsaved" @click="rich = true">Subtitle, icon, unsaved badge</button>
  <button type="button" data-demo-state="dialog-not-expandable" @click="small = true">Not expandable</button>

  <MovableDialog v-model="basic" name="demo-basic" max-width="520">
    <v-card>
      <DialogTitle :on-close="() => (basic = false)">Drag me by the title</DialogTitle>
      <v-card-text>Double-click the title or use the button to go full screen (remembered).</v-card-text>
    </v-card>
  </MovableDialog>

  <MovableDialog v-model="rich" name="demo-rich" max-width="520">
    <v-card>
      <DialogTitle
        subtitle="Second line"
        icon="mdi-pencil"
        icon-color="primary"
        unsaved
        :on-close="() => (rich = false)"
      >
        Edit item
      </DialogTitle>
      <v-card-text>Long body text. </v-card-text>
    </v-card>
  </MovableDialog>

  <MovableDialog v-model="small" name="demo-small" :expandable="false" max-width="360">
    <v-card>
      <DialogTitle>Small confirmation</DialogTitle>
      <v-card-text>No full-screen button; it can still be dragged.</v-card-text>
      <v-card-actions><v-btn @click="small = false">Close</v-btn></v-card-actions>
    </v-card>
  </MovableDialog>
</template>
