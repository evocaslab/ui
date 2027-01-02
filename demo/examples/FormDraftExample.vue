<script setup lang="ts">
import { nextTick, onBeforeUnmount, reactive, ref, useTemplateRef } from "vue";
import { clearFormDrafts, useFormDraft } from "@evocaslab/ui";

interface Person {
  name: string;
  note: string;
}
const isPerson = (value: unknown): value is Person =>
  typeof value === "object" && value !== null && typeof (value as Person).name === "string" && typeof (value as Person).note === "string";

const open = ref(true);
// Keep the draft while the form is open; closing it (Cancel, or a finished save) clears it.
const draft = useFormDraft("demo-person", { validate: isPerson, open });
const form = reactive<Person>(draft.restore() ?? { name: "", note: "" });
const restored = draft.restore() !== undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
function changed(): void {
  clearTimeout(timer);
  timer = setTimeout(() => draft.save({ ...form }), 300);
}
onBeforeUnmount(() => clearTimeout(timer));
// Closing takes the buttons away: the line that says so takes the focus.
const closed = useTemplateRef<HTMLElement>("closed");
async function close(): Promise<void> {
  open.value = false;
  await nextTick();
  closed.value?.focus();
}
</script>

<template>
  <form v-if="open" @submit.prevent="close">
    <p v-if="restored">Your earlier draft was restored. Reload the page: typed text stays until you close the form.</p>
    <v-text-field v-model="form.name" label="Name" @update:model-value="changed" />
    <v-text-field v-model="form.note" label="Note" @update:model-value="changed" />
    <v-btn type="submit" color="primary" variant="flat" class="me-2">Save and close</v-btn>
    <v-btn @click="close">Cancel</v-btn>
  </form>
  <p v-else ref="closed" tabindex="-1">Closed: the draft is gone.</p>
  <!-- On sign-out call clearFormDrafts() so the next person never sees the last one's work. -->
  <div class="mt-2"><v-btn variant="text" @click="clearFormDrafts()">Simulate sign-out</v-btn></div>
</template>
