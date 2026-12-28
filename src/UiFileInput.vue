<script setup lang="ts">
import { computed, getCurrentScope, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";

import "./shell/shell.css";
import "./files/fileInput.css";
import { checkFiles, dragHasFiles, filesOf, formatSize } from "./files/fileRules";
import type { FileReject, SizeUnits, UiFileEntry } from "./files/fileRules";
import { fmt } from "./lists/listText";
import { useAnnouncer } from "./shell/announce";
import { useFocusAfterRemoval, useFocusWhileBusy } from "./shell/keepFocus";
import { useShellText } from "./shell/shellText";

/**
 * Adds files three ways with the same checks: a real "Choose files" button (picker), drag and drop onto the zone,
 * and paste (Ctrl+V while focus is in the zone, or anywhere on the page with `paste-anywhere`). Files that pass
 * `accept`, `max-size` and `max-files` are emitted as `add`; each refused file is listed with its reason (also
 * emitted as `reject`) until dismissed. The app owns the files: pass them back as `items` to get the list with
 * progress, Cancel / Remove / Retry (events `cancel`, `remove`, `retry`) and the `preview` slot. When a file or a refusal
 * goes away, the focus moves to the next row's button, or to "Choose files" after the last one; `busy` leaves the focus
 * on "Choose files" if it is there. A screen reader hears when an entry's state becomes `done`. `accept` is a hint for
 * the picker and a first filter, never security: the server checks the bytes. At least 44 px targets; texts come
 * from the shell config (`fileChoose`, …), so an app translates them once. Sizes are decimal, written in the page's
 * language; with
 * `size-units="binary"` (1 KB = 1024 B) a 20 MiB `max-size` reads "20 MB". `size-limit-text` rewords the size limit
 * line of this input (`{n}` is the formatted size) and an empty string hides it.
 * With `drop-anywhere`, a file drag anywhere on the page is accepted: the browser never opens a dropped file in place
 * of the page, a drop outside the zone goes through the same checks, and the zone shows its drop state while files
 * are dragged over the page. The `dragging` event (true / false) tells the app when a file drag is over the page (or,
 * without `drop-anywhere`, over the zone), so it can show its own full-page overlay. Disabled or busy, a drop anywhere
 * is still swallowed but adds nothing.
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
    /** Accept a file drop anywhere on the page, not only on the zone (the page is never replaced by the file). */
    dropAnywhere?: boolean;
    /** Passed to the picker input: "environment" or "user" opens the camera on phones. */
    capture?: "environment" | "user";
    /** The picker chooses a folder (`webkitdirectory`) and adds every file in it; implies several files. */
    directory?: boolean;
    hint?: string;
    /** Units of every size shown; `binary` counts 1024 B as 1 KB. */
    sizeUnits?: SizeUnits;
    /** Replaces the size limit line (`fileLimitSize` by default); `""` hides it. */
    sizeLimitText?: string;
  }>(),
  { multiple: false, sizeUnits: "decimal" },
);
const emit = defineEmits<{
  add: [files: File[]];
  reject: [rejects: FileReject[]];
  remove: [id: UiFileEntry["id"]];
  cancel: [id: UiFileEntry["id"]];
  retry: [id: UiFileEntry["id"]];
  dragging: [active: boolean];
}>();
defineSlots<{ preview?: (props: { entry: UiFileEntry }) => unknown }>();

const text = useShellText();
const id = useId();
const root = ref<HTMLElement>();
const picker = ref<HTMLInputElement>();
const chooser = ref<HTMLButtonElement>();
const rejectList = ref<HTMLElement>();
const itemList = ref<HTMLElement>();
const over = ref(false);
const rejects = ref<FileReject[]>([]);
const status = ref("");
const pageOver = ref(false);
useFocusAfterRemoval(
  () => rejects.value,
  () => rejectList.value,
  () => chooser.value,
);
// The state counts too: Cancel, Retry and Remove replace each other in the row.
useFocusAfterRemoval(
  () => (props.items ?? []).map((entry) => `${String(entry.id)} ${entry.state ?? ""}`).join("\n"),
  () => itemList.value,
  () => chooser.value,
);
let depth = 0;
let pageDepth = 0;
let dragging = false;

const several = computed(() => props.multiple || props.directory === true);
const choose = computed(() => props.buttonLabel ?? (several.value ? text.fileChooseMany : text.fileChoose));
const off = computed(() => props.disabled === true || props.busy === true);
const held = useFocusWhileBusy(() => chooser.value, () => props.busy === true);

// The "✓" of a finished upload is silent: say it. Uploads that end together are one message.
const announce = useAnnouncer(() => root.value);
const uploaded: string[] = [];
watch(
  () => (props.items ?? []).map((entry) => ({ id: entry.id, name: entry.file.name, done: entry.state === "done" })),
  (now, before) => {
    const names = now.filter((entry) => entry.done && before.some((old) => old.id === entry.id && !old.done)).map((entry) => entry.name);
    if (names.length === 0) return;
    uploaded.push(...names);
    announce(() => {
      const all = uploaded.splice(0);
      return fmt(text.fileUploaded, { n: all.length === 1 ? (all[0] ?? "") : all.length });
    });
  },
);
const size = (bytes: number): string => formatSize(bytes, props.sizeUnits);
const limits = computed(() => {
  const parts: string[] = [];
  if (props.maxSize !== undefined) parts.push(fmt(props.sizeLimitText ?? text.fileLimitSize, { n: size(props.maxSize) }));
  if (props.multiple && props.maxFiles !== undefined) parts.push(fmt(text.fileLimitCount, { n: props.maxFiles }));
  return parts.filter((part) => part !== "").join(", ");
});
const hintText = computed(() => [props.hint, limits.value].filter((part) => part !== undefined && part !== "").join(" · "));

function reasonText(reject: FileReject): string {
  const n = reject.file.name;
  switch (reject.reason) {
    case "type": return fmt(text.fileRejectType, { n });
    case "size": return fmt(text.fileRejectSize, { n, m: size(reject.limit ?? 0) });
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

function openPicker(): void {
  if (!off.value) picker.value?.click();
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

function setDragging(value: boolean): void {
  if (dragging === value) return;
  dragging = value;
  emit("dragging", value);
}

function onDragEnter(event: DragEvent): void {
  if (off.value || !dragHasFiles(event.dataTransfer)) return;
  depth += 1;
  over.value = true;
  if (props.dropAnywhere !== true) setDragging(true);
}
function onDragOver(event: DragEvent): void {
  if (off.value || !dragHasFiles(event.dataTransfer)) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
}
function onDragLeave(): void {
  depth = Math.max(0, depth - 1);
  if (depth > 0) return;
  over.value = false;
  if (props.dropAnywhere !== true) setDragging(false);
}
function onDrop(event: DragEvent): void {
  depth = 0;
  over.value = false;
  if (props.dropAnywhere !== true) setDragging(false);
  if (off.value || !dragHasFiles(event.dataTransfer)) return;
  event.preventDefault();
  take(filesOf(event.dataTransfer));
}

// drop-anywhere: the same counting on the document, so leaving the window (depth back to 0) ends the drag.
function endPageDrag(): void {
  pageDepth = 0;
  pageOver.value = false;
  setDragging(false);
}
function onDocumentDragEnter(event: DragEvent): void {
  if (off.value || !dragHasFiles(event.dataTransfer)) return;
  pageDepth += 1;
  pageOver.value = true;
  setDragging(true);
}
function onDocumentDragLeave(): void {
  if (pageDepth === 0) return;
  pageDepth -= 1;
  if (pageDepth === 0) endPageDrag();
}
function onDocumentDragOver(event: DragEvent): void {
  if (!dragHasFiles(event.dataTransfer)) return;
  // Cancelled even when off, so the browser never opens the file in place of the page.
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = off.value ? "none" : "copy";
}
function onDocumentDrop(event: DragEvent): void {
  endPageDrag();
  depth = 0;
  over.value = false;
  if (!dragHasFiles(event.dataTransfer)) return;
  // Another file input keeps its own native drop; a zone (this one or another) that took the drop cancelled it.
  if (event.target instanceof HTMLInputElement && event.target.type === "file") return;
  if (event.defaultPrevented) return;
  event.preventDefault();
  take(filesOf(event.dataTransfer));
}

const documentDragListeners = [
  ["dragenter", onDocumentDragEnter],
  ["dragleave", onDocumentDragLeave],
  ["dragover", onDocumentDragOver],
  ["drop", onDocumentDrop],
  ["dragend", endPageDrag],
] as const;

onMounted(() => {
  if (props.pasteAnywhere === true) document.addEventListener("paste", onDocumentPaste);
  if (props.dropAnywhere === true) for (const [type, listener] of documentDragListeners) document.addEventListener(type, listener);
});
if (getCurrentScope() !== undefined) {
  onBeforeUnmount(() => {
    document.removeEventListener("paste", onDocumentPaste);
    for (const [type, listener] of documentDragListeners) document.removeEventListener(type, listener);
  });
}

function percent(entry: UiFileEntry): number {
  return Math.round(Math.min(1, Math.max(0, entry.progress ?? 0)) * 100);
}
</script>

<template>
  <div ref="root" class="ui-files" :class="{ 'ui-files--compact': compact }" @paste="onPaste">
    <span :id="`${id}-label`" class="ui-files__label">{{ label }}</span>
    <div
      class="ui-files__zone"
      :class="{ 'ui-files__zone--over': over || pageOver, 'ui-files__zone--disabled': off }"
      :aria-busy="busy ? 'true' : undefined"
      role="group"
      :aria-labelledby="`${id}-label`"
      :aria-describedby="hintText === '' ? undefined : `${id}-hint`"
      @dragenter="onDragEnter"
      @dragover="onDragOver"
      @dragleave="onDragLeave"
      @drop="onDrop"
    >
      <button ref="chooser" type="button" class="ui-btn" :disabled="off && (disabled || !held)" :aria-disabled="held || undefined" @click="openPicker">{{ choose }}</button>
      <span class="ui-files__hint">{{ over || pageOver ? text.fileDropActive : `${several ? text.fileDropHintMany : text.fileDropHint}, ${text.filePasteHint}` }}</span>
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
    <ul v-if="rejects.length > 0" ref="rejectList" class="ui-files__rejects" role="alert">
      <li v-for="(reject, index) in rejects" :key="`${reject.file.name}-${index}`" class="ui-files__reject">
        <span>{{ reasonText(reject) }}</span>
        <button type="button" class="ui-btn" @click="rejects = rejects.filter((r) => r !== reject)">{{ text.fileDismiss }}</button>
      </li>
    </ul>
    <ul v-if="items !== undefined && items.length > 0" ref="itemList" class="ui-files__list">
      <li v-for="entry in items" :key="entry.id" class="ui-files__item">
        <span v-if="$slots.preview" class="ui-files__preview"><slot name="preview" :entry="entry" /></span>
        <span class="ui-files__meta">
          <span class="ui-files__name">{{ entry.file.name }}</span>
          <span class="ui-files__size">{{ size(entry.file.size) }}<template v-if="entry.state === 'done'"> ✓</template></span>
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
