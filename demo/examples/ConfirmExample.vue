<script setup lang="ts">
import { ref } from "vue";

import { UiConfirmDialog, UiConfirmHost, useConfirm } from "@evocaslab/ui";

const { confirm } = useConfirm();
const answer = ref("No question asked yet.");
const direct = ref(false);
const caution = ref(false);
const work = ref(false);
const busy = ref(false);
const failure = ref("");
const reason = ref("");
const typed = ref(false);
const longLabels = ref(false);
const unsaved = ref(false);
const note = ref("");

// The guard may be async: it can open a second question and wait for the answer.
async function leaveEditor(): Promise<boolean> {
  if (note.value === "") return true;
  return confirm({ title: "Discard the note?", confirmLabel: "Discard", destructive: true });
}

function reject(): void {
  busy.value = true;
  failure.value = "";
  setTimeout(() => {
    busy.value = false;
    if (reason.value === "") failure.value = "A reason is required.";
    else {
      work.value = false;
      answer.value = `Rejected: ${reason.value}.`;
    }
  }, 800);
}

async function remove(): Promise<void> {
  const yes = await confirm({ title: "Delete report?", message: "The report cannot be restored.", target: "Report 12", confirmLabel: "Delete", destructive: true });
  answer.value = yes ? "Deleted." : "Kept.";
}
async function publish(): Promise<void> {
  answer.value = (await confirm({ title: "Publish the weekly deck?", confirmLabel: "Publish" })) ? "Published." : "Not published.";
}
</script>

<template>
  <button type="button" data-demo-state="confirm-destructive" @click="remove">Delete (Cancel is focused)</button>
  <button type="button" @click="publish">Publish (Confirm is focused)</button>
  <button type="button" @click="caution = true">Warning tone (risky, not destructive; Cancel is focused)</button>
  <button type="button" @click="direct = true">The dialog on its own</button>
  <button type="button" data-demo-state="confirm-busy-error" @click="work = true">With fields, busy and error</button>
  <button type="button" @click="typed = true">Type the name to confirm</button>
  <button type="button" @click="longLabels = true">Long labels and an extra action (wraps, stacks under 480 px)</button>
  <button type="button" @click="unsaved = true">Unsaved changes (guard vetoes a close)</button>
  <p aria-live="polite">{{ answer }}</p>
  <!-- Once, inside v-app, near the root of a real app. -->
  <UiConfirmHost />
  <UiConfirmDialog
    v-model="typed"
    title="Delete account?"
    message="This removes all your data."
    target="ann@example.com"
    confirm-value="ann@example.com"
    confirm-label="Delete"
    destructive
    @confirm="answer = 'Account deleted.'"
    @cancel="answer = 'Account kept.'"
  />
  <UiConfirmDialog
    v-model="longLabels"
    title="Підтвердьте дію ключем доступу або паролем"
    confirm-label="Підтвердити паролем"
    cancel-label="Скасувати"
    @confirm="answer = 'Confirmed.'"
    @cancel="answer = 'Cancelled.'"
  >
    <template #alt><v-btn type="button" prepend-icon="mdi-key-variant">Підтвердити ключем доступу</v-btn></template>
  </UiConfirmDialog>
  <UiConfirmDialog v-model="unsaved" title="Edit note" confirm-label="Save" :guard="leaveEditor" @confirm="answer = 'Note saved.'" @cancel="answer = 'Note discarded.'">
    <label>Note <input class="demo-input" v-model="note" /></label>
  </UiConfirmDialog>
  <UiConfirmDialog
    v-model="caution"
    title="Change the shared rate?"
    message="Every team that uses it sees the new value."
    confirm-label="Change rate"
    warning
    @confirm="answer = 'Rate changed.'"
    @cancel="answer = 'Rate kept.'"
  />
  <UiConfirmDialog v-model="direct" title="Archive list?" target="Lists / 2020" confirm-label="Archive" @confirm="answer = 'Archived.'" @cancel="answer = 'Not archived.'" />
  <UiConfirmDialog
    v-model="work"
    title="Reject request?"
    subtitle="Request 41"
    icon="mdi-close-octagon-outline"
    confirm-icon="mdi-close"
    confirm-label="Reject"
    destructive
    :busy="busy"
    :error="failure"
    :close-on-confirm="false"
    @confirm="reject"
  >
    <label>Reason <input class="demo-input" v-model="reason" /></label>
  </UiConfirmDialog>
</template>
