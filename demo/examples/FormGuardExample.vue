<script setup lang="ts">
import { onMounted, reactive } from "vue";
import { DiscardDialog, UiToastHost, useFormGuard, useToasts } from "@evocaslab/ui";

const form = reactive({ name: "Ada", note: "" });
// A page form: leaving the page or closing the tab while it is dirty asks first (vue-router is picked up by itself).
// With a draftKey the typed values survive a tab crash or a version reload.
const guard = useFormGuard(() => form, { draftKey: "demo-profile" });
const toasts = useToasts();

onMounted(() => {
  const draft = guard.restoreDraft<typeof form>();
  if (draft) Object.assign(form, draft);
});

function save(): void {
  // Persist the form, then take the values as the clean state: the draft is dropped and leaving does not ask.
  guard.rebase();
  toasts.push({ kind: "success", message: "Saved" });
}
</script>

<template>
  <form @submit.prevent="save">
    <v-text-field v-model="form.name" label="Name" />
    <v-text-field v-model="form.note" label="Note" />
    <p v-if="guard.dirty.value">Unsaved changes: they are kept as a draft, so a reload brings them back.</p>
    <v-btn type="submit" color="primary" variant="flat" class="me-3">Save</v-btn>
    <router-link to="/theme">Leave this page</router-link>
  </form>
  <DiscardDialog :guard="guard" />
  <UiToastHost />
</template>
