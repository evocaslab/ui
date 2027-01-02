/**
 * A list over rows the server filters, sorts and pages (`serverList`): the list's state becomes a request, and the answer
 * becomes the rows, the total (or "more") and the request state. It sits on top of `useList` and changes nothing in it.
 */
import { onScopeDispose, ref, shallowRef, watch } from "vue";

import type { FacetCounts } from "./facets";
import { afterSave } from "./listChanges";
import type { ListDefinition, ListQuery, SortDirection } from "./listDefinition";
import type { ListRecord } from "./record";
import { resolveDateRange, todayIn, type DateRange } from "./relativeDates";
import { useList, type List, type UseListOptions } from "./useList";

/** What to ask the server for. `FK` and `SK` are the record's filter and sort keys, so a key it lacks does not compile. */
export interface ListRequest<FK extends string = string, SK extends string = string> {
  /** The search text, trimmed; "" for none. */
  q: string;
  /** The one field to search in (`searchIn`); absent for all. */
  qIn?: string;
  /** Chosen values by filter; a filter that is off, or does not apply in the layout shown, is absent. */
  filters: Partial<Record<FK, readonly string[]>>;
  /** Values the rows must not have. */
  exclude: Partial<Record<FK, readonly string[]>>;
  /** `date-range` filters as days, both inclusive ("last 7 days" is already worked out); they are not in `filters`. */
  ranges: Partial<Record<FK, DateRange>>;
  /** The sort levels, first one first; empty for the server's own order. */
  sort: readonly { key: SK; direction: SortDirection }[];
  /** How many rows to answer with at most. */
  limit: number;
}

/** A page by position: the matching rows from `offset`, and how many match over all pages. */
export interface OffsetPage<R> {
  rows: readonly R[];
  total: number;
  /** `ListSource.facets` and `ListSource.quickCounts`, when the server counts them. */
  facets?: FacetCounts;
  quickCounts?: Record<string, number>;
}

/** A page by cursor: the rows after the request's `cursor`, and the cursor of the next page (null on the last one). */
export interface CursorPage<R> {
  rows: readonly R[];
  next: string | null;
  facets?: FacetCounts;
  quickCounts?: Record<string, number>;
}

/** `signal` is aborted when the answer is no longer wanted; pass it to `fetch`. */
export interface ListFetchContext {
  signal: AbortSignal;
}

/** Numbered pages. */
export interface OffsetSource<R, FK extends string, SK extends string> {
  paging?: "offset";
  fetch: (request: ListRequest<FK, SK> & { offset: number }, context: ListFetchContext) => Promise<OffsetPage<R>>;
}

/** "Load more": the pages are put one under the other. `cursor` is null for the first page. */
export interface CursorSource<R, FK extends string, SK extends string> {
  paging: "cursor";
  fetch: (request: ListRequest<FK, SK> & { cursor: string | null }, context: ListFetchContext) => Promise<CursorPage<R>>;
}

export type ServerListSource<R, FK extends string = string, SK extends string = string> = OffsetSource<R, FK, SK> | CursorSource<R, FK, SK>;

interface Loaded<R> {
  rows: readonly R[];
  /** Offset: the rows matching; cursor: the next page's cursor. */
  total: number;
  next: string | null;
  /** Cursor: how many pages `rows` holds. */
  pages: number;
  facets: FacetCounts;
  quickCounts: Record<string, number>;
}

const nothing = { rows: [], total: 0, next: null, pages: 0, facets: {}, quickCounts: {} } as const;

type PagelessRequest = Omit<ListRequest, "limit">;

/** The filters of the query in the server's words: values, exclusions, and date ranges as days. */
function filtersOf<R>(record: ListRecord<R>, query: ListQuery, applies: (key: string) => boolean): Pick<ListRequest, "filters" | "exclude" | "ranges"> {
  const on = record.filters.filter((filter) => applies(filter.key));
  const today = todayIn(record.timeZone);
  const chosen = (lists: Record<string, string[]> | undefined, kinds: typeof on): Record<string, string[]> =>
    Object.fromEntries(kinds.flatMap(({ key }) => (lists?.[key] === undefined ? [] : [[key, [...lists[key]]]])));
  const isRange = (filter: { kind: string }): boolean => filter.kind === "date-range";
  return {
    filters: chosen(query.filters, on.filter((filter) => !isRange(filter))),
    exclude: chosen(query.exclude, on),
    ranges: Object.fromEntries(
      on.filter(isRange).flatMap(({ key }) => {
        const range = resolveDateRange(query.filters[key]?.[0] ?? "", { today, weekStart: record.weekStart ?? 1 });
        return range === undefined ? [] : [[key, range]];
      }),
    ),
  };
}

/** The query without its page; a sort the record does not have is left out. */
function requestOf<R>(record: ListRecord<R>, query: ListQuery, applies: (key: string) => boolean): PagelessRequest {
  const levels = [...(query.sort === null ? [] : [query.sort]), ...(query.then ?? [])];
  return {
    q: query.q.trim(),
    ...(query.qIn === undefined ? {} : { qIn: query.qIn }),
    ...filtersOf(record, query, applies),
    sort: levels.filter((level) => record.sortKeys.includes(level.key)).map(({ key, direction }) => ({ key, direction })),
  };
}

/** The record with edits that load the list again once saved (an undo saves through the same edit). */
function withReload<R>(definition: ListDefinition<R>, reload: () => Promise<void>): ListDefinition<R> {
  return { ...definition, columns: definition.columns.map((column) => (column.edit === undefined ? column : { ...column, edit: afterSave(column.edit, reload) })) };
}

interface Ask {
  request: ListRequest;
  offset: number;
  /** Cursor: how many pages to have. */
  pages: number;
}

interface FetchInput<R> {
  source: ServerListSource<R>;
  rowId: (row: R) => string;
  signal: AbortSignal;
  /** Cursor: the pages that are here already. */
  from: Loaded<R>;
}

/** The rows the source answers with: one page by offset, or by cursor the pages still missing in `from`. */
async function fetchRows<R>(ask: Ask, { source, rowId, signal, from }: FetchInput<R>): Promise<Loaded<R>> {
  if (source.paging !== "cursor") return { ...nothing, ...(await source.fetch({ ...ask.request, offset: ask.offset }, { signal })) };
  let loaded = from;
  while (loaded.pages < ask.pages && (loaded.pages === 0 || loaded.next !== null) && !signal.aborted) {
    const page = await source.fetch({ ...ask.request, cursor: loaded.next }, { signal });
    // A row that moved between two requests can come twice; the list needs each id once.
    const seen = new Set(loaded.rows.map(rowId));
    loaded = { ...loaded, ...page, rows: [...loaded.rows, ...page.rows.filter((row) => !seen.has(rowId(row)))], pages: loaded.pages + 1 };
  }
  return loaded;
}

/** The last answer, and the refs of a list source that show it. */
function createAnswer<R>() {
  const refs = { rows: shallowRef<readonly R[]>([]), total: ref(0), hasMore: ref(false), facets: shallowRef<FacetCounts>({}), quickCounts: shallowRef<Record<string, number>>({}), error: shallowRef<unknown>(null) };
  // `key` is the request the rows answer, "" for none.
  const last: { key: string; loaded: Loaded<R> } = { key: "", loaded: nothing };
  function settle(key: string, loaded: Loaded<R>, failure: unknown): void {
    Object.assign(last, { key, loaded });
    refs.rows.value = loaded.rows;
    refs.total.value = loaded.total;
    refs.hasMore.value = loaded.next !== null;
    refs.facets.value = loaded.facets;
    refs.quickCounts.value = loaded.quickCounts;
    refs.error.value = failure;
  }
  return { refs, last, settle };
}

/** Runs the requests, one at a time: a new one aborts the one before, and only the newest answer is shown. */
function createLoader<R>(input: Pick<FetchInput<R>, "source" | "rowId"> & { ask: () => Ask }) {
  const { refs, last, settle } = createAnswer<R>();
  const loading = ref(false);
  let running: AbortController | null = null;
  let latest: Promise<void> = Promise.resolve();
  let isOver = false;

  async function run(again: boolean): Promise<void> {
    running?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    running = controller;
    const wanted = input.ask();
    // More pages by cursor are added to the same answer; another offset is another answer.
    const key = JSON.stringify([wanted.request, input.source.paging === "cursor" ? 0 : wanted.offset]);
    const isSame = key === last.key;
    loading.value = true;
    try {
      const next = await fetchRows(wanted, { ...input, signal, from: isSame && !again ? last.loaded : nothing });
      if (!signal.aborted) settle(key, next, null);
    } catch (failure) {
      if (!signal.aborted) {
        // A refresh that fails keeps the rows: they still answer this request (the list marks them stale).
        if (!again || !isSame) settle("", nothing, failure ?? new Error("The list could not be loaded"));
        if (again) throw failure;
      }
    } finally {
      if (running === controller) loading.value = false;
    }
    // A refresh that a newer load took over ends with that one; nobody waits for any other load.
    if (signal.aborted && again && !isOver) await latest;
  }

  return {
    source: { ...refs, loading },
    /** Load what the list asks for now. `again` asks anew for rows already here, and rejects when that fails. */
    load(again: boolean): Promise<void> {
      latest = run(again);
      return latest;
    },
    stop(): void {
      isOver = true;
      running?.abort();
    },
  };
}

/**
 * The list of a record whose rows the server filters, sorts and pages:
 * `serverList(orders, { fetch: (request, { signal }) => api.orders(request, signal) })`. `fetch` gets the search, filters,
 * date ranges, sort and limit with an `offset` and answers `{ rows, total }`; with `paging: "cursor"` it gets a `cursor`,
 * answers `{ rows, next }` and the list offers "Load more". A new request aborts the one before, and a late answer is
 * dropped. The rows stay while the next ones load. `list.refresh` asks again (call it on `retry` and after a change of
 * your own); an edit in place does so by itself. With a query cache, let `fetch` read through it. Call it in `setup`.
 */
export function serverList<R, K extends string, FK extends string, SK extends string>(
  record: ListRecord<R, K, FK, SK>,
  source: ServerListSource<R, NoInfer<FK>, NoInfer<SK>>,
  options?: Omit<UseListOptions<R>, "refresh">,
): List<R>;
export function serverList<R>(record: ListRecord<R>, source: ServerListSource<R>, options: Omit<UseListOptions<R>, "refresh"> = {}): List<R> {
  const isCursor = source.paging === "cursor";
  const ask = (): Ask => ({
    request: { ...requestOf(record, list.query, list.filterApplies), limit: isCursor ? list.pageSize.value : list.range.value.limit },
    offset: list.range.value.offset,
    pages: list.query.page,
  });
  const loader = createLoader<R>({ source, rowId: record.rowId, ask });
  const { total, hasMore, ...shown } = loader.source;

  /** One page of the query frozen for an export. */
  async function fetchPage(query: ListQuery): Promise<readonly R[]> {
    const limit = record.pageSize ?? 25;
    const wanted = { request: { ...requestOf(record, query, list.filterApplies), limit }, offset: (query.page - 1) * limit, pages: 1 };
    return (await fetchRows(wanted, { source, rowId: record.rowId, signal: new AbortController().signal, from: nothing })).rows;
  }
  async function reload(): Promise<void> {
    try {
      await loader.load(true);
    } catch {
      list.stale.value = true;
    }
  }

  const list: List<R> = useList(
    withReload(record, reload),
    { ...shown, ...(isCursor ? { hasMore } : { total, fetchPage }) },
    { ...options, refresh: () => loader.load(true) },
  );
  watch(() => JSON.stringify(ask()), () => void loader.load(false), { immediate: true });
  onScopeDispose(loader.stop);
  return list;
}
