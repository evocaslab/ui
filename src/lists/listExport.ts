import { computed, ref, watch, type ComputedRef, type Ref } from "vue";

import { rowsForTarget, toCsv } from "./csv";
import {
  browserExportJobsStore,
  createJobPoller,
  isActiveJob,
  onTabShown,
  tabHidden,
  type ExportAdapter,
  type ExportJob,
  type ExportJobStatus,
  type ExportJobsStore,
} from "./exportJobs";
import type { ListColumn, ListDefinition, ListQuery, SelectionTarget } from "./listDefinition";
import type { ListSelection } from "./selection";
import { logTechnical, userCause } from "./userError";

/** Rows an export builds in the browser at most; a larger one runs as a server job. */
export const DEFAULT_INLINE_LIMIT = 2000;
/** Recent jobs a list remembers. */
const MAX_JOBS = 10;

/** The export the dialog shows: counting, over the server's cap, paging in the browser, done, a server job, or failed. */
export type ExportRun =
  | { kind: "counting" }
  | { kind: "over-limit"; count: number; limit: number }
  | { kind: "paging"; done: number; total: number }
  | { kind: "downloaded"; rows: number }
  | { kind: "job"; jobId: string }
  | { kind: "cancelled" }
  | { kind: "failed"; error: string; final?: boolean };

export interface ListExport {
  /** The export of the open dialog; null before the first click and after `close`. */
  run: Ref<ExportRun | null>;
  /** True while counting or paging (the button shows "Exporting…"). */
  busy: ComputedRef<boolean>;
  /** Recent server jobs, newest first (the Exports menu); kept in the store across reloads. */
  jobs: Ref<ExportJob[]>;
  /** Freeze the query, selection and visible columns now and export them. Ignored while one is counting or paging. */
  start: () => Promise<void>;
  /** Stop the run: paging stops, a server job is cancelled. */
  cancel: () => Promise<void>;
  /** Run a failed or cancelled export again: the same frozen query (a failed job starts a new job). */
  retry: () => Promise<void>;
  /** Forget the run (the dialog closed). Paging in the browser stops; a server job keeps running in the Exports menu. */
  close: () => void;
  /** Drop a job from the menu, cancelling it first while it runs. */
  remove: (jobId: string) => Promise<void>;
  /** Jobs that finished while the tab was hidden; back to 0 once it is shown. The title carries "(n)" meanwhile. */
  finishedHidden: Ref<number>;
}

export interface ListExportContext<R> {
  definition: ListDefinition<R>;
  query: ListQuery;
  selection: ListSelection;
  columns: () => readonly ListColumn<R>[];
  /** Rows matching the current query (the count without an adapter). */
  total: () => number;
  fetchPage?: ((query: ListQuery) => Promise<readonly R[]>) | undefined;
  fetchAll?: ((query: ListQuery) => Promise<readonly R[]>) | undefined;
  adapter?: ExportAdapter | undefined;
  inlineLimit?: number | undefined;
  store?: ExportJobsStore | undefined;
  /** Hands the built file to the user; a Blob link by default. */
  download?: ((name: string, csv: string) => void) | undefined;
}

interface Frozen<R> {
  query: ListQuery;
  columns: ListColumn<R>[];
  target: SelectionTarget | null;
  key: string;
}

function copyLists(lists: Record<string, string[]>): Record<string, string[]> {
  return Object.fromEntries(Object.entries(lists).map(([key, values]) => [key, [...values]]));
}

/** A plain copy of the query on page 1: later edits of the list do not change the export. */
export function frozenQuery(query: ListQuery): ListQuery {
  return {
    page: 1,
    q: query.q,
    qIn: query.qIn,
    sort: query.sort === null ? null : { ...query.sort },
    then: query.then?.map((level) => ({ ...level })),
    filters: copyLists(query.filters),
    exclude: query.exclude === undefined ? undefined : copyLists(query.exclude),
  };
}

function newKey(): string {
  // getRandomValues works outside secure contexts too (randomUUID does not), so no Math.random fallback is needed.
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function blobDownload(name: string, csv: string): void {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** The cause the dialog may show (see `userCause`); a technical error goes to the console and shows nothing. */
function messageOf(error: unknown): string {
  logTechnical(error, "list export failed");
  return userCause(error);
}

function freeze<R>(context: ListExportContext<R>): Frozen<R> {
  const target = context.selection.any.value ? context.selection.target(context.query) : null;
  const base = target?.mode === "matching" ? target.query : context.query;
  return { query: frozenQuery(base), columns: [...context.columns()], target, key: newKey() };
}

/** Rows the export holds: the ticked ids, all matching but the unticked ones, or the count. */
function wantedRows(target: SelectionTarget | null, count: number): number {
  if (target?.mode === "ids") return target.ids.length;
  return target?.mode === "matching" ? Math.max(0, count - target.excluded.length) : count;
}

interface Pager<R> {
  context: ListExportContext<R>;
  frozen: Frozen<R>;
  count: number;
  cancelled: () => boolean;
  progress: (done: number) => void;
}

/** Every row of the frozen query, page by page through `fetchPage` (else one `fetchAll`); null when cancelled. */
async function pageThrough<R>(pager: Pager<R>): Promise<R[] | null> {
  const { context, frozen } = pager;
  if (context.fetchPage === undefined) {
    const rows = (await context.fetchAll?.(frozen.query)) ?? [];
    return pager.cancelled() ? null : [...rows];
  }
  const size = context.definition.pageSize ?? 25;
  const pages = Math.max(1, Math.ceil(pager.count / size));
  const ids = frozen.target?.mode === "ids" ? new Set(frozen.target.ids) : null;
  const excluded = new Set(frozen.target?.mode === "matching" ? frozen.target.excluded : []);
  // The rows the export will hold, so the progress matches its total.
  const held = (row: R): boolean => {
    const rowId = context.definition.rowId(row);
    return ids === null ? !excluded.has(rowId) : ids.has(rowId);
  };
  const rows: R[] = [];
  let found = 0;
  for (let page = 1; page <= pages; page += 1) {
    const chunk = await context.fetchPage({ ...frozen.query, page });
    if (pager.cancelled()) return null;
    rows.push(...chunk);
    found += chunk.filter(held).length;
    pager.progress(found);
    // A short page is the last one; a selection by ids stops once every id is in.
    if (chunk.length < size || (ids !== null && found >= ids.size)) break;
  }
  return rows;
}

/** The jobs list, its store and the poller that keeps running jobs up to date. */
function createJobs<R>(context: ListExportContext<R>, finishedHidden: Ref<number>) {
  const store = context.store ?? browserExportJobsStore();
  const listId = context.definition.id;
  const jobs = ref<ExportJob[]>(context.adapter === undefined ? [] : store.read(listId));
  const persist = (): void => store.write(listId, jobs.value);
  function update(jobId: string, status: ExportJobStatus): void {
    const at = jobs.value.findIndex((job) => job.jobId === jobId);
    const job = jobs.value[at];
    if (job === undefined) return;
    const finished = isActiveJob(job.status) && !isActiveJob(status);
    jobs.value = jobs.value.map((other, index) => (index === at ? { ...job, status } : other));
    persist();
    if (!isActiveJob(status)) poller?.stop(jobId);
    if (finished && status.state === "done" && tabHidden()) finishedHidden.value += 1;
  }
  const poller = context.adapter === undefined ? undefined : createJobPoller(context.adapter, update);
  for (const job of jobs.value) if (isActiveJob(job.status)) poller?.watch(job.jobId);
  function add(job: ExportJob): void {
    const all = [job, ...jobs.value.filter((other) => other.jobId !== job.jobId)];
    jobs.value = all.slice(0, MAX_JOBS);
    // A job no longer remembered is no longer polled either.
    for (const cut of all.slice(MAX_JOBS)) poller?.stop(cut.jobId);
    persist();
    poller?.watch(job.jobId);
  }
  function drop(jobId: string): void {
    poller?.stop(jobId);
    jobs.value = jobs.value.filter((job) => job.jobId !== jobId);
    persist();
  }
  return { jobs, update, add, drop };
}

/** "(n) " before the page title while jobs finished unseen in a hidden tab; the title comes back when it is shown. */
function titleBadge(finishedHidden: Ref<number>): void {
  if (typeof document === "undefined") return;
  let base: string | null = null;
  watch(finishedHidden, (count) => {
    if (count > 0) {
      base ??= document.title;
      document.title = `(${String(count)}) ${base}`;
    } else if (base !== null) {
      document.title = base;
      base = null;
    }
  });
  onTabShown(() => {
    finishedHidden.value = 0;
  });
}

type Jobs = ReturnType<typeof createJobs>;

/** The state of one list's export, shared by the steps below. */
interface Engine<R> {
  context: ListExportContext<R>;
  run: Ref<ExportRun | null>;
  store: Jobs;
  canPage: boolean;
  inlineLimit: number;
  /** The last frozen export, for Retry. */
  current: Frozen<R> | null;
  /** Bumped by every start, cancel and close: a step of an older run sees it changed and stops. */
  generation: number;
}

/** One run's frozen export, its count and its generation. */
interface Step<R> {
  frozen: Frozen<R>;
  count: number;
  own: number;
}

async function inlineStep<R>(engine: Engine<R>, step: Step<R>): Promise<void> {
  const { context, run } = engine;
  const { frozen, count, own } = step;
  const total = wantedRows(frozen.target, count);
  run.value = { kind: "paging", done: 0, total };
  const cancelled = (): boolean => own !== engine.generation;
  const progress = (done: number): void => {
    run.value = { kind: "paging", done, total };
  };
  const rows = await pageThrough({ context, frozen, count, cancelled, progress });
  if (rows === null) return;
  const chosen = rowsForTarget(context.definition, rows, frozen.target);
  (context.download ?? blobDownload)(`${context.definition.id}.csv`, toCsv(frozen.columns, chosen));
  run.value = { kind: "downloaded", rows: chosen.length };
}

async function jobStep<R>(engine: Engine<R>, adapter: ExportAdapter, step: Step<R>): Promise<void> {
  const { frozen, count, own } = step;
  const columns = frozen.columns.map((column) => column.key);
  const { jobId } = await adapter.start({ query: frozen.query, columns, format: "csv", idempotencyKey: frozen.key });
  if (own !== engine.generation) return;
  const status: ExportJobStatus = { state: "queued", done: 0, total: count };
  engine.store.add({ jobId, createdAt: new Date().toISOString(), query: frozen.query, columns, status });
  engine.run.value = { kind: "job", jobId };
}

/** Choose the path from the count: over the server's cap, built here, or a server job. */
async function routeStep<R>(engine: Engine<R>, step: Step<R>, limit: number | undefined): Promise<void> {
  const { context, run } = engine;
  const { target } = step.frozen;
  const wanted = wantedRows(target, step.count);
  const byIds = target?.mode === "ids";
  if (!byIds && limit !== undefined && wanted > limit) {
    run.value = { kind: "over-limit", count: wanted, limit };
  } else if (engine.canPage && (context.adapter === undefined || byIds || wanted <= engine.inlineLimit)) {
    await inlineStep(engine, step);
  } else if (context.adapter !== undefined && (byIds || (!engine.canPage && target?.mode === "matching" && target.excluded.length > 0))) {
    // A server job takes a query, not ids: it would export every match instead of the ticked rows.
    logTechnical(new Error("ticked rows need a list that can page"), "list export failed");
    run.value = { kind: "failed", error: "", final: true };
  } else if (context.adapter === undefined ||(target?.mode === "matching" && target.excluded.length > 0)) {
    // A server job takes a query, not "all but these ids": such a selection is limited to what the browser builds.
    run.value = { kind: "over-limit", count: wanted, limit: engine.inlineLimit };
  } else {
    await jobStep(engine, context.adapter, { ...step, count: wanted });
  }
}

async function go<R>(engine: Engine<R>, frozen: Frozen<R>): Promise<void> {
  engine.generation += 1;
  const own = engine.generation;
  engine.current = frozen;
  engine.run.value = { kind: "counting" };
  try {
    const { context } = engine;
    const { count, limit } = context.adapter === undefined ? { count: context.total(), limit: undefined } : await context.adapter.estimate(frozen.query);
    if (own === engine.generation) await routeStep(engine, { frozen, count, own }, limit);
  } catch (error) {
    if (own === engine.generation) engine.run.value = { kind: "failed", error: messageOf(error) };
  }
}

const isBusy = (run: ExportRun | null): boolean => run?.kind === "counting" || run?.kind === "paging";

async function cancelStep<R>(engine: Engine<R>): Promise<void> {
  const now = engine.run.value;
  if (now?.kind === "job") {
    try {
      await engine.context.adapter?.cancel(now.jobId);
    } catch {
      // Not cancelled: the job keeps its state and the next poll shows it.
      return;
    }
    const job = engine.store.jobs.value.find((candidate) => candidate.jobId === now.jobId);
    if (job !== undefined) engine.store.update(now.jobId, { ...job.status, state: "cancelled" });
  } else if (isBusy(now)) {
    engine.generation += 1;
    engine.run.value = { kind: "cancelled" };
  }
}

async function retryStep<R>(engine: Engine<R>): Promise<void> {
  const now = engine.run.value;
  const { context, store } = engine;
  const job = now?.kind === "job" ? store.jobs.value.find((candidate) => candidate.jobId === now.jobId) : undefined;
  if (job !== undefined) {
    // A finished job is not started again under its old key: a new key makes a new job for the same query.
    const columns = job.columns.flatMap((key) => context.definition.columns.filter((column) => column.key === key));
    await go(engine, { query: job.query, columns, target: null, key: newKey() });
  } else if (engine.current !== null) {
    // A failed count or start keeps its key: if the server did start the job, it answers with that job.
    await go(engine, engine.current);
  }
}

async function removeStep<R>(engine: Engine<R>, jobId: string): Promise<void> {
  const job = engine.store.jobs.value.find((candidate) => candidate.jobId === jobId);
  if (job !== undefined && isActiveJob(job.status)) await engine.context.adapter?.cancel(jobId).catch(() => undefined);
  engine.store.drop(jobId);
  const now = engine.run.value;
  if (now?.kind === "job" && now.jobId === jobId) engine.run.value = null;
}

/**
 * Export for one list. Without an adapter the frozen query is paged through the source and built here (today's
 * behaviour). With `adapter`, the count decides: at most `inlineLimit` rows (or a selection) are built here, a larger
 * export runs as a server job; over the server's `limit` the run says so.
 */
export function createListExport<R>(context: ListExportContext<R>): ListExport {
  const finishedHidden = ref(0);
  const engine: Engine<R> = {
    context,
    run: ref<ExportRun | null>(null),
    store: createJobs(context, finishedHidden),
    canPage: context.fetchPage !== undefined || context.fetchAll !== undefined,
    inlineLimit: context.inlineLimit ?? DEFAULT_INLINE_LIMIT,
    current: null,
    generation: 0,
  };
  titleBadge(finishedHidden);
  const busy = computed(() => isBusy(engine.run.value));
  return {
    run: engine.run,
    busy,
    jobs: engine.store.jobs,
    start: async () => (busy.value ? undefined : go(engine, freeze(context))),
    cancel: async () => cancelStep(engine),
    retry: async () => retryStep(engine),
    close() {
      if (busy.value) engine.generation += 1;
      engine.run.value = null;
    },
    remove: async (jobId) => removeStep(engine, jobId),
    finishedHidden,
  };
}
