<script setup lang="ts">
import { computed, getCurrentScope, onBeforeUnmount, onMounted, ref, useId } from "vue";

import "./shell/shell.css";
import "./files/fileInput.css";
import { checkFiles, dragHasFiles, filesOf, formatBytes } from "./files/fileRules";
import type { FileReject, UiFileEntry } from "./files/fileRules";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";

/**
 * Adds files three ways with the same checks: a real "Choose files" button (picker), drag and drop onto the zone,
 * and paste (Ctrl+V while focus is in the zone, or anywhere on the page with `paste-anywhere`). Files that pass
 * `accept`, `max-size` and `max-files` are emitted as `add`; each refused file is listed with its reason (also
 * emitted as `reject`) until dismissed. The app owns the files: pass them back as `items` to get the list with
 * progress, Cancel / Remove / Retry (events `cancel`, `remove`, `retry`) and the `preview` slot. `accept` is a hint for
 * the picker and a first filter, never security: the server checks the bytes. At least 44 px targets; texts come
 * from the shell config (`fileChoose`, …), so an app translates them once.
 */
const props = withDefaults(
  defineProps<{
    label: string;
    accept?: string;
    multiple?: boolean;
    maxSize?: number;
    maxFiles?: number;
    items?: readonly UiFileEntry[];
    disabled?: boolean;
    /** Work is running (a save, an upload): the picker is off and the zone says so to assistive technology. */
    busy?: boolean;
    /** One line: the button and the hint in a row, no dashed box. Drop and paste still work on it. */
    compact?: boolean;
    /** Replaces the picker button text (`fileChoose` / `fileChooseMany` by default). */
    buttonLabel?: string;
    pasteAnywhere?: boolean;
    /** Passed to the picker input: "environment" or "user" opens the camera on phones. */
    capture?: "environment" | "user";
    /** The picker chooses a folder (`webkitdirectory`) and adds every file in it; implies several files. */
    directory?: boolean;
    hint?: string;
  }>(),
  { multiple: false },
);
const emit = defineEmits<{
  add: [files: File[]];
  reject: [rejects: FileReject[]];
  remove: [id: UiFileEntry["id"]];
  cancel: [id: UiFileEntry["id"]];
  retry: [id: UiFileEntry["id"]];
}>();
defineSlots<{ preview?: (props: { entry: UiFileEntry }) => unknown }>();

const text = useShellText();
const id = useId();
const root = ref<HTMLElement>();
const picker = ref<HTMLInputElement>();
const over = ref(false);
const rejects = ref<FileReject[]>([]);
const status = ref("");
let depth = 0;

const several = computed(() => props.multiple || props.directory === true);
const choose = computed(() => props.buttonLabel ?? (several.value ? text.fileChooseMany : text.fileChoose));
const off = computed(() => props.disabled === true || props.busy === true);
const limits = computed(() => {
  const parts: string[] = [];
  if (props.maxSize !== undefined) parts.push(fmt(text.fileLimitSize, { n: formatBytes(props.maxSize) }));
  if (props.multiple && props.maxFiles !== undefined) parts.push(fmt(text.fileLimitCount, { n: props.maxFiles }));
  return parts.join(", ");
});
const hintText = computed(() => [props.hint, limits.value].filter((part) => part !== undefined && part !== "").join(" · "));

function reasonText(reject: FileReject): string {
  const n = reject.file.name;
  switch (reject.reason) {
    case "type": return fmt(text.fileRejectType, { n });
    case "size": return fmt(text.fileRejectSize, { n, m: formatBytes(reject.limit ?? 0) });
    case "count": return fmt(text.fileRejectCount, { n, m: reject.limit ?? 0 });
    case "empty": return fmt(text.fileRejectEmpty, { n });
    default: return fmt(text.fileRejectDuplicate, { n });
  }
}

function take(files: File[]): void {
  if (off.value || files.length === 0) return;
  const existing = several.value ? (props.items ?? []).map((entry) => entry.file) : [];
  const { accepted, rejected } = checkFiles(files, { accept: props.accept, maxSize: props.maxSize, maxFiles: props.maxFiles, multiple: several.value, existing });
  rejects.value = rejected;
  status.value = accepted.length > 0 ? fmt(text.fileAdded, { n: accepted.length === 1 ? (accepted[0]?.name ?? "") : accepted.length }) : "";
  if (rejected.length > 0) emit("reject", rejected);
  if (accepted.length > 0) emit("add", accepted);
}

function onPick(event: Event): void {
  const input = event.target as HTMLInputElement;
  take([...(input.files ?? [])]);
  input.value = "";
}

function onPaste(event: ClipboardEvent): void {
  const files = filesOf(event.clipboardData);
  if (files.length === 0) return;
  event.preventDefault();
  take(files);
}
function onDocumentPaste(event: ClipboardEvent): void {
  const target = event.target;
  if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
  if (root.value?.contains(target as Node)) return;
  onPaste(event);
}

function onDragEnter(event: DragEvent): void {
  if (off.value || !dragHasFiles(event.dataTransfer)) return;
  depth += 1;
  over.value = true;
}
function onDragOver(event: DragEvent): void {
  if (off.value || !dragHasFiles(event.dataTransfer)) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
}
function onDragLeave(): void {
  depth = Math.max(0, depth - 1);
  if (depth === 0) over.value = false;
}
function onDrop(event: DragEvent): void {
  depth = 0;
  over.value = false;
  if (off.value || !dragHasFiles(event.dataTransfer)) return;
  event.preventDefault();
  take(filesOf(event.dataTransfer));
}

onMounted(() => {
  if (props.pasteAnywhere === true) document.addEventListener("paste", onDocumentPaste);
});
if (getCurrentScope() !== undefined) onBeforeUnmount(() => document.removeEventListener("paste", onDocumentPaste));

function percent(entry: UiFileEntry): number {
  return Math.round(Math.min(1, Math.max(0, entry.progress ?? 0)) * 100);
}
</script>

<template>
  <div ref="root" class="ui-files" :class="{ 'ui-files--compact': compact }" @paste="onPaste">
    <span :id="`${id}-label`" class="ui-files__label">{{ label }}</span>
    <div
      class="ui-files__zone"
      :class="{ 'ui-files__zone--over': over, 'ui-files__zone--disabled': off }"
      :aria-busy="busy ? 'true' : undefined"
      role="group"
      :aria-labelledby="`${id}-label`"
      :aria-describedby="hintText === '' ? undefined : `${id}-hint`"
      @dragenter="onDragEnter"
      @dragover="onDragOver"
      @dragleave="onDragLeave"
      @drop="onDrop"
    >
      <button type="button" class="ui-btn" :disabled="off" @click="picker?.click()">{{ choose }}</button>
      <span class="ui-files__hint">{{ over ? text.fileDropActive : `${several ? text.fileDropHintMany : text.fileDropHint}, ${text.filePasteHint}` }}</span>
      <input
        ref="picker"
        class="ui-files__input"
        type="file"
        tabindex="-1"
        aria-hidden="true"
        :accept="accept"
        :multiple="several"
        :webkitdirectory="directory"
        :capture="capture"
        :disabled="off"
        @change="onPick"
      />
    </div>
    <p v-if="hintText !== ''" :id="`${id}-hint`" class="ui-files__hint">{{ hintText }}</p>
    <ul v-if="rejects.length > 0" class="ui-files__rejects" role="alert">
      <li v-for="(reject, index) in rejects" :key="`${reject.file.name}-${index}`" class="ui-files__reject">
        <span>{{ reasonText(reject) }}</span>
        <button type="button" class="ui-btn" @click="rejects = rejects.filter((r) => r !== reject)">{{ text.fileDismiss }}</button>
      </li>
    </ul>
    <ul v-if="items !== undefined && items.length > 0" class="ui-files__list">
      <li v-for="entry in items" :key="entry.id" class="ui-files__item">
        <span v-if="$slots.preview" class="ui-files__preview"><slot name="preview" :entry="entry" /></span>
        <span class="ui-files__meta">
          <span class="ui-files__name">{{ entry.file.name }}</span>
          <span class="ui-files__size">{{ formatBytes(entry.file.size) }}<template v-if="entry.state === 'done'"> ✓</template></span>
          <progress
            v-if="entry.state === 'uploading'"
            class="ui-files__bar"
            max="100"
            :value="percent(entry)"
            :aria-label="fmt(text.fileProgress, { n: entry.file.name, m: percent(entry) })"
          ></progress>
          <span v-if="entry.state === 'error' && entry.error" class="ui-files__error" role="alert">{{ entry.error }}</span>
        </span>
        <button v-if="entry.state === 'uploading'" type="button" class="ui-btn" @click="emit('cancel', entry.id)">
          {{ fmt(text.fileCancel, { n: entry.file.name }) }}
        </button>
        <button v-else-if="entry.state === 'error'" type="button" class="ui-btn" @click="emit('retry', entry.id)">
          {{ fmt(text.fileRetry, { n: entry.file.name }) }}
        </button>
        <button v-if="entry.state !== 'uploading'" type="button" class="ui-btn" @click="emit('remove', entry.id)">
          {{ fmt(text.fileRemove, { n: entry.file.name }) }}
        </button>
      </li>
    </ul>
    <span class="ui-sr" role="status">{{ status }}</span>
  </div>
</template>
