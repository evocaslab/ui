import { getCurrentScope, onScopeDispose } from "vue";

import type { ListQuery } from "./listDefinition";
import { readJson, writeJson, type KeyValueStorage } from "./storage";

export type ExportFormat = "csv";
export type ExportJobState = "queued" | "running" | "done" | "failed" | "cancelled" | "expired";

/** How many rows match a query, and the server's cap on one export (absent: no cap). */
export interface ExportEstimate {
  count: number;
  limit?: number | undefined;
}

/** What a server export starts from: the query frozen at click time and the visible column ids in their order. */
export interface ExportStartRequest {
  query: ListQuery;
  /** Column keys, never labels. */
  columns: string[];
  format: ExportFormat;
  /** The same key for the same click: a double click or a retried request is one job. */
  idempotencyKey: string;
}

export interface ExportJobStatus {
  state: ExportJobState;
  /** Rows written so far, of `total`. */
  done: number;
  total: number;
  /** A closed error code or message of a failed job. */
  error?: string | undefined;
  /** The signed download link of a finished job. */
  url?: string | undefined;
  /** ISO 8601 time when `url` stops working. */
  expiresAt?: string | undefined;
}

/**
 * The app's server export, over its own API (no framework here). `estimate` counts, `start` begins a job, `status`
 * reports on it (polled with backoff), `cancel` stops it; `subscribe` (SSE or WebSocket) replaces polling when given
 * and returns its unsubscribe.
 */
export interface ExportAdapter {
  estimate: (query: ListQuery) => Promise<ExportEstimate>;
  start: (request: ExportStartRequest) => Promise<{ jobId: string }>;
  status: (jobId: string) => Promise<ExportJobStatus>;
  cancel: (jobId: string) => Promise<void>;
  subscribe?: (jobId: string, onStatus: (status: ExportJobStatus) => void) => () => void;
}

/** One server export the list remembers (the Exports menu): what it was started from and its last status. */
export interface ExportJob {
  jobId: string;
  /** ISO 8601 time of the click. */
  createdAt: string;
  query: ListQuery;
  columns: string[];
  status: ExportJobStatus;
}

/** Where a list keeps its export jobs, so they survive a reload; the browser's localStorage when absent. */
export interface ExportJobsStore {
  read: (listId: string) => ExportJob[];
  write: (listId: string, jobs: ExportJob[]) => void;
}

const KEY_PREFIX = "ui.list.exports.v1.";
const STATES: readonly string[] = ["queued", "running", "done", "failed", "cancelled", "expired"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isJob(value: unknown): value is ExportJob {
  if (!isRecord(value) || !isRecord(value["status"]) || !isRecord(value["query"])) return false;
  const status = value["status"];
  return (
    typeof value["jobId"] === "string" &&
    typeof value["createdAt"] === "string" &&
    Array.isArray(value["columns"]) &&
    typeof status["state"] === "string" &&
    STATES.includes(status["state"]) &&
    typeof status["done"] === "number" &&
    typeof status["total"] === "number"
  );
}

/** The default store: this browser's localStorage (or the given storage), never throwing; unreadable entries are dropped. */
export function browserExportJobsStore(storage?: KeyValueStorage): ExportJobsStore {
  return {
    read(listId) {
      const stored = readJson(KEY_PREFIX + listId, storage);
      return Array.isArray(stored) ? stored.filter(isJob) : [];
    },
    write(listId, jobs) {
      writeJson(KEY_PREFIX + listId, jobs, storage);
    },
  };
}

export const isActiveJob = (status: ExportJobStatus): boolean => status.state === "queued" || status.state === "running";

/** Poll delays in ms: 1 s, 2 s, 5 s, then 10 s for as long as the job runs. */
export const EXPORT_POLL_DELAYS: readonly number[] = [1000, 2000, 5000, 10_000];

export const tabHidden = (): boolean => typeof document !== "undefined" && document.visibilityState === "hidden";

interface Watcher {
  attempt: number;
  timer: ReturnType<typeof setTimeout> | undefined;
  /** A poll came due while the tab was hidden; it runs when the tab is shown. */
  waiting: boolean;
  unsubscribe: (() => void) | undefined;
}

export interface JobPoller {
  watch: (jobId: string) => void;
  stop: (jobId: string) => void;
}

/**
 * Follows running jobs: `subscribe` when the adapter has it, else polls with the backoff above while the tab is visible
 * (a poll due while hidden waits for the tab). A failed poll is retried on the next delay. Timers, subscriptions and the
 * visibility listener end with the effect scope.
 */
export function createJobPoller(adapter: ExportAdapter, onStatus: (jobId: string, status: ExportJobStatus) => void): JobPoller {
  const watchers = new Map<string, Watcher>();
  function schedule(jobId: string, watcher: Watcher): void {
    const delay = EXPORT_POLL_DELAYS[Math.min(watcher.attempt, EXPORT_POLL_DELAYS.length - 1)] ?? 10_000;
    watcher.attempt += 1;
    watcher.timer = setTimeout(() => void poll(jobId), delay);
  }
  async function poll(jobId: string): Promise<void> {
    const watcher = watchers.get(jobId);
    if (watcher === undefined) return;
    watcher.timer = undefined;
    if (tabHidden()) {
      watcher.waiting = true;
      return;
    }
    try {
      onStatus(jobId, await adapter.status(jobId));
    } catch {
      // A failed poll is tried again on the next delay.
    }
    if (watchers.get(jobId) === watcher) schedule(jobId, watcher);
  }
  function stop(jobId: string): void {
    const watcher = watchers.get(jobId);
    clearTimeout(watcher?.timer);
    watcher?.unsubscribe?.();
    watchers.delete(jobId);
  }
  function watch(jobId: string): void {
    if (watchers.has(jobId)) return;
    const watcher: Watcher = { attempt: 0, timer: undefined, waiting: false, unsubscribe: undefined };
    watchers.set(jobId, watcher);
    if (adapter.subscribe === undefined) schedule(jobId, watcher);
    else watcher.unsubscribe = adapter.subscribe(jobId, (status) => onStatus(jobId, status));
  }
  onTabShown(() => {
    for (const [jobId, watcher] of watchers) {
      if (!watcher.waiting) continue;
      watcher.waiting = false;
      void poll(jobId);
    }
  });
  if (getCurrentScope() !== undefined) onScopeDispose(() => [...watchers.keys()].forEach(stop));
  return { watch, stop };
}

/** Run `shown` each time the tab becomes visible, until the effect scope ends. */
export function onTabShown(shown: () => void): void {
  if (typeof document === "undefined") return;
  const onVisible = (): void => {
    if (!tabHidden()) shown();
  };
  document.addEventListener("visibilitychange", onVisible);
  if (getCurrentScope() !== undefined) onScopeDispose(() => document.removeEventListener("visibilitychange", onVisible));
}
