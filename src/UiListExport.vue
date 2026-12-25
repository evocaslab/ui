<script setup lang="ts" generic="R">
import "./lists/lists.css";
import { computed, nextTick, ref, useId, useTemplateRef, watch } from "vue";

import { toTsv } from "./lists/csv";
import type { ExportJob, ExportJobStatus } from "./lists/exportJobs";
import type { ExportRun, ListExport } from "./lists/listExport";
import { fmt, useListText, type ListText } from "./lists/listText";
import type { List } from "./lists/useList";
import { copyText } from "./shell/clipboard";

/**
 * Export of a list: "Export CSV" opens a dialog that freezes the query, the selection and the visible columns at the
 * click. A small result (or a selection) is paged through the source and downloaded with progress and Cancel; with
 * `exportAdapter` a larger one runs as a server job (queued / running with progress, Cancel, then a download link with
 * its expiry; a failure names its code with Retry; over the server's limit the dialog asks to narrow the filters).
 * Focus moves into the dialog and back to the button on close; Escape closes; a server job keeps running. The
 * "Exports" menu lists recent jobs (state, rows, time, download, delete) and survives a reload; a job that finishes
 * in a hidden tab puts "(n)" before the page title and is announced. "Copy rows" copies the selected rows on screen (or
 * all shown rows) as a tab-separated table. `UiListToolbar` includes it when `list.exports` is set.
 */
const props = withDefaults(defineProps<{ list: List<R>; copy?: boolean }>(), { copy: true });
const text = useListText();
const open = ref(false);
const titleId = useId();
const trigger = useTemplateRef<HTMLButtonElement>("trigger");
const dialog = useTemplateRef<HTMLDivElement>("dialog");
const exports = computed<ListExport | undefined>(() => props.list.exports);

async function openExport(): Promise<void> {
  // A second click while the dialog is open only brings focus back to it: one click, one export.
  const started = open.value ? undefined : exports.value?.start();
  open.value = true;
  await nextTick();
  dialog.value?.focus();
  await started;
}

function close(): void {
  open.value = false;
  exports.value?.close();
  trigger.value?.focus();
}

function jobOf(run: ExportRun | null): ExportJob | undefined {
  return run?.kind === "job" ? exports.value?.jobs.value.find((job) => job.jobId === run.jobId) : undefined;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" });
}

const STATE_TEXT: Record<ExportJobStatus["state"], keyof ListText> = {
  queued: "exportQueued",
  running: "exportRunning",
  done: "exportReady",
  failed: "exportFailed",
  cancelled: "exportCancelled",
  expired: "exportExpired",
};

function stateText(status: ExportJobStatus): string {
  return fmt(text[STATE_TEXT[status.state]], { error: status.error ?? "" });
}

type Action = "cancel" | "retry" | "close";
interface Body {
  message: string;
  progress?: { done: number; total: number };
  error?: string;
  link?: { url: string; expires: string };
  note?: string;
  actions: Action[];
}

function jobBody(job: ExportJob): Body {
  const { status } = job;
  if (status.state === "queued" || status.state === "running") {
    return { message: stateText(status), progress: { done: status.done, total: status.total }, note: text.exportServerNote, actions: ["cancel", "close"] };
  }
  if (status.state === "done" && status.url !== undefined) {
    const expires = status.expiresAt === undefined ? "" : fmt(text.exportExpires, { time: formatTime(status.expiresAt) });
    return { message: `${stateText(status)}: ${String(status.total)}`, link: { url: status.url, expires }, actions: ["close"] };
  }
  if (status.state === "failed") return { message: "", error: stateText(status), actions: ["retry", "close"] };
  return { message: stateText(status), actions: ["retry", "close"] };
}

function bodyOf(run: ExportRun | null): Body {
  if (run === null || run.kind === "counting") return { message: text.exportCounting, actions: ["close"] };
  if (run.kind === "paging") return { message: fmt(text.exportProgress, { done: run.done, total: run.total }), progress: { done: run.done, total: run.total }, actions: ["cancel"] };
  if (run.kind === "over-limit") return { message: fmt(text.exportOverLimit, { n: run.count, limit: run.limit }), actions: ["close"] };
  if (run.kind === "downloaded") return { message: fmt(text.exportDownloaded, { n: run.rows }), actions: ["close"] };
  if (run.kind === "cancelled") return { message: text.exportCancelled, actions: ["retry", "close"] };
  if (run.kind === "failed") return { message: "", error: run.error === "" ? text.exportFailedGeneric : fmt(text.exportFailed, { error: run.error }), actions: run.final === true ? ["close"] : ["retry", "close"] };
  const job = jobOf(run);
  return job === undefined ? { message: text.exportCounting, actions: ["close"] } : jobBody(job);
}

const body = computed(() => bodyOf(exports.value?.run.value ?? null));
const actionText: Record<Action, keyof ListText> = { cancel: "cancel", retry: "retry", close: "close" };
function act(action: Action): void {
  if (action === "close") close();
  else if (action === "cancel") void exports.value?.cancel();
  else void exports.value?.retry();
}

// Announced politely: the outcome of "Copy rows", and a job that finished while the tab was hidden.
const announcement = ref("");
watch(
  () => exports.value?.finishedHidden.value ?? 0,
  (count, before) => {
    if (count > before) announcement.value = text.exportFinished;
  },
);

const copyable = computed(() => {
  const { rows, selection, definition } = props.list;
  const chosen = rows.value.filter((row) => selection.isSelected(definition.rowId(row)));
  return chosen.length > 0 ? chosen : rows.value;
});
async function copyRows(): Promise<void> {
  const done = await copyText(toTsv(props.list.visibleColumns.value, copyable.value));
  announcement.value = done ? text.rowsCopied : text.rowsCopyFailed;
}

const activeJobs = computed(() => (exports.value?.jobs.value ?? []).filter((job) => job.status.state === "queued" || job.status.state === "running").length);
</script>

<template>
  <div v-if="exports" class="ui-toolbar__group ui-export" data-group="export">
    <button
      ref="trigger"
      type="button"
      class="ui-list__btn"
      data-export-csv
      aria-haspopup="dialog"
      :aria-expanded="open"
      :aria-busy="exports.busy.value"
      @click="openExport()"
    >
      {{ exports.busy.value ? text.exporting : text.exportCsv }}
    </button>
    <button v-if="copy && list.rows.value.length > 0" type="button" class="ui-list__btn" data-copy-rows @click="copyRows()">{{ text.copyRows }}</button>

    <details v-if="exports.jobs.value.length > 0" class="ui-list__pop ui-export__menu" data-exports-menu>
      <summary class="ui-list__btn">
        {{ text.exports }}
        <span v-if="activeJobs > 0" class="ui-list__badge" aria-hidden="true">{{ activeJobs }}</span>
      </summary>
      <ul class="ui-export__jobs ui-filters__panel" :aria-label="text.exports">
        <li v-for="job in exports.jobs.value" :key="job.jobId" class="ui-export__job" data-export-job :data-state="job.status.state">
          <span data-job-state>{{ stateText(job.status) }}</span>
          <span>{{ fmt(text.exportProgress, { done: job.status.done, total: job.status.total }) }}</span>
          <time :datetime="job.createdAt">{{ formatTime(job.createdAt) }}</time>
          <a v-if="job.status.state === 'done' && job.status.url" class="ui-list__btn" :href="job.status.url" download data-job-download>{{ text.exportDownload }}</a>
          <button type="button" class="ui-list__btn" data-job-delete @click="exports.remove(job.jobId)">{{ text.exportDelete }}</button>
        </li>
      </ul>
    </details>

    <div
      v-if="open"
      ref="dialog"
      class="ui-export__dialog ui-filters__panel"
      role="dialog"
      :aria-labelledby="titleId"
      tabindex="-1"
      data-export-dialog
      @keydown.esc.stop="close()"
    >
      <h2 :id="titleId" class="ui-export__title">{{ text.exportCsv }}</h2>
      <p v-if="body.message !== ''" data-export-message>{{ body.message }}</p>
      <progress v-if="body.progress" :max="Math.max(1, body.progress.total)" :value="body.progress.done" :aria-label="text.exporting" data-export-progress />
      <p v-if="body.error" role="alert" data-export-error>{{ body.error }}</p>
      <p v-if="body.link">
        <a :href="body.link.url" download class="ui-list__btn" data-export-download>{{ text.exportDownload }}</a>
        {{ body.link.expires }}
      </p>
      <p v-if="body.note" class="ui-export__note">{{ body.note }}</p>
      <div class="ui-export__actions">
        <button v-for="action in body.actions" :key="action" type="button" class="ui-list__btn" :data-export-action="action" @click="act(action)">
          {{ text[actionText[action]] }}
        </button>
      </div>
    </div>
    <span class="ui-list__sr" role="status" data-export-live>{{ announcement }}</span>
  </div>
</template>
