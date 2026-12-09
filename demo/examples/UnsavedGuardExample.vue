<script setup lang="ts">
import { reactive, ref } from "vue";
import { DialogTitle, DiscardDialog, MovableDialog, useUnsavedGuard } from "@evocaslab/ui";

const open = ref(false);
const form = reactive({ name: "Ada", note: "" });
const guard = useUnsavedGuard(open, () => form);

function save(): void {
  // Persist the form, then close: a saved dialog never asks.
  open.value = false;
}
</script>

<template>
  <button type="button" @click="open = true">Edit profile</button>
  <p>Open it, change a field, then press Cancel, Esc, or reload the tab.</p>

  <MovableDialog :model-value="open" name="demo-guard" max-width="480" persistent @update:model-value="guard.update">
    <v-card>
      <DialogTitle :unsaved="guard.dirty.value" :on-close="guard.requestClose">Edit profile</DialogTitle>
      <v-card-text>
        <v-text-field v-model="form.name" label="Name" />
        <v-text-field v-model="form.note" label="Note" />
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn @click="guard.requestClose()">Cancel</v-btn>
        <v-btn color="primary" variant="flat" @click="save">Save</v-btn>
      </v-card-actions>
    </v-card>
  </MovableDialog>
  <DiscardDialog :guard="guard" />
</template>
