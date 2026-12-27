<script setup lang="ts">
import { onBeforeUnmount, reactive, ref } from "vue";
import { UiFileInput } from "@evocaslab/ui";
import type { UiFileEntry } from "@evocaslab/ui";

const items = ref<UiFileEntry[]>([]);
const dragging = ref(false);
const timers = new Map<UiFileEntry["id"], ReturnType<typeof setInterval>>();
let next = 1;

function upload(entry: UiFileEntry): void {
  entry.state = "uploading";
  entry.progress = 0;
  timers.set(entry.id, setInterval(() => {
    entry.progress = Math.min(1, (entry.progress ?? 0) + 0.2);
    if (entry.progress >= 1) finish(entry);
  }, 300));
}
function finish(entry: UiFileEntry): void {
  clearInterval(timers.get(entry.id));
  entry.state = entry.file.name.includes("fail") ? "error" : "done";
  if (entry.state === "error") entry.error = "The server refused this file.";
}
function add(files: File[]): void {
  for (const file of files) {
    const entry = reactive<UiFileEntry>({ id: next++, file, state: "queued" });
    items.value.push(entry);
    upload(entry);
  }
}
function drop(id: UiFileEntry["id"]): void {
  clearInterval(timers.get(id));
  items.value = items.value.filter((entry) => entry.id !== id);
}
function retry(id: UiFileEntry["id"]): void {
  const entry = items.value.find((e) => e.id === id);
  if (entry) upload(entry);
}
onBeforeUnmount(() => timers.forEach((timer) => clearInterval(timer)));
</script>

<template>
  <UiFileInput
    label="Attachments"
    hint="Images, PDF or a JSON file. A file with “fail” in its name is refused by the pretend server."
    accept="image/*,.pdf,.json"
    multiple
    paste-anywhere
    drop-anywhere
    :max-size="2_000_000"
    :max-files="4"
    :items="items"
    @add="add"
    @cancel="drop"
    @remove="drop"
    @retry="retry"
    @dragging="dragging = $event"
  >
    <template #preview="{ entry }">
      <span aria-hidden="true">{{ entry.file.type.startsWith("image/") ? "🖼" : "📄" }}</span>
    </template>
  </UiFileInput>
  <!-- drop-anywhere: a file dropped anywhere on the page is added; `dragging` drives an app's own overlay -->
  <p v-if="dragging" role="status">Drop the files anywhere on the page.</p>
  <div data-demo-state="file-input-disabled" style="margin-block: 1rem">
    <UiFileInput label="Attachments (locked)" hint="Disabled: the picker and the zone do nothing." disabled @add="add" />
  </div>
  <div data-demo-state="file-input-busy">
    <UiFileInput label="Attachments (saving)" hint="Busy: the form is being saved, so no file can be added." busy @add="add" />
  </div>
</template>
