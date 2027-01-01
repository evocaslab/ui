import { computed, reactive, ref, shallowRef, watch, watchEffect, type ComputedRef, type Ref } from "vue";

import { useShellText, type ShellText } from "../shell/shellText";
import type { FacetCounts } from "./facets";
import type { FilterOption, ListDefinition, ListFilter, ListQuery } from "./listDefinition";
import { toCsv } from "./csv";
import { resolveDateRange, todayIn } from "./relativeDates";
import { useList, type List } from "./useList";

/** One recorded action: who did what to which item, and when. */
export interface AuditEntry {
  id: string;
  /** When it happened: an ISO 8601 instant ("2026-11-28T09:15:00Z"). */
  at: string;
  actor: { id: string; label: string };
  /** The app's action key ("invoice.approve"); the adapter's `actionLabel` turns it into text. */
  action: string;
  entity: { type: string; id: string; label: string };
  /** Shown on demand under the row: a sentence, or field -> value pairs. */
  /** How it ended ("success", "denied"); shown in the Outcome column when the log asks for it. */
  outcome?: string;
  /** The network address it came from; shown in the Address column when the log asks for it. */
  address?: string;
  details?: string | Readonly<Record<string, string | number | boolean | null>>;
}

/** The filterable fields of an entry. */
export type AuditFacetKey = "actor" | "action" | "entityType";

/** What the log asks the adapter for. */
export interface AuditLogRequest {
  /** The search box's text ("" for none); an adapter that cannot search may ignore it. */
  q: string;
  /** Chosen values per field ("is"); an empty list means any. Actor ids, action keys, entity types. */
  filters: Readonly<Record<AuditFacetKey, readonly string[]>>;
  /** Values the entries must not have ("is not"). */
  exclude: Readonly<Record<AuditFacetKey, readonly string[]>>;
  /** The item id typed in the "Item ID" filter ("" or absent for any); only with `entityIdFilter`. */
  entityId?: string;
  /** Values of the app's own `extraFilters`, by filter key; only filters with a value are listed. */
  extra?: Readonly<Record<string, readonly string[]>>;
  /** First and last day of the chosen time range, inclusive, "YYYY-MM-DD" in the log's time zone; absent for all time. */
  from?: string;
  to?: string;
  /** null for the newest page; else the `next` cursor of the page before. */
  cursor: string | null;
  /** Entries to return at most. */
  limit: number;
}

/** One option of a filter with the number of entries it matches within the other filters. */
export interface AuditFacet {
  value: string;
  /** Shown text; the actor's label, for example. Absent: the adapter's label function, else the value. */
  label?: string;
  count: number;
}

/** One page of entries, newest first. */
export interface AuditLogPage {
  rows: readonly AuditEntry[];
  /** Options with counts for the filters; the log keeps the last ones it got. */
  facets?: Partial<Record<AuditFacetKey, readonly AuditFacet[]>>;
  /** The cursor of the next (older) page; null when there is none. */
  next: string | null;
}

/** A label for a key: a function or a map; a key it does not know shows as itself. */
export type AuditLabels = ((key: string) => string) | Readonly<Record<string, string>>;

/** What the app gives the log: the fetch, labels from its i18n, and links to its items. */
export interface AuditLogAdapter {
  fetch: (request: AuditLogRequest) => Promise<AuditLogPage>;
  actionLabel?: AuditLabels;
  entityTypeLabel?: AuditLabels;
  /** The item's page, or undefined when it has none (deleted, or not viewable): the label then shows as plain text. */
  itemHref?: (entityType: string, entityId: string) => string | undefined;
}

export interface AuditLogOptions {
  /** IANA zone the times are shown in and the time range is counted in ("Europe/Kyiv"); default the browser's. */
  timeZone?: string;
  /** BCP 47 tag for the time format; default the browser's. */
  locale?: string;
  /** Entries per request; default 50. */
  pageSize?: number;
  /** The list id (saved views, layout prefs); default "audit-log". */
  id?: string;
  /** Put in front of the URL keys, for a second log on the same route. */
  urlPrefix?: string;
  /** Extra columns after the item column. */
  columns?: readonly ("outcome" | "address")[];
  /** Adds an "Item ID" text filter; its value goes to the request as `entityId`. */
  entityIdFilter?: boolean;
  /** The app's own filters (not facets); their chosen values go to the request as `extra`. */
  extraFilters?: readonly ListFilter[];
  /**
   * Tells a refused read from a plain failure: given the fetch's error, return "forbidden" (no right to read) or
   * "step-up" (needs a fresh proof); the log then sets `blocked` and `UiAuditLog` shows its `blocked` slot.
   */
  classifyError?: (error: unknown) => AuditBlocked | undefined;
  /** First day of the week for "this week": 0 = Sunday, 1 = Monday (default). */
  weekStart?: 0 | 1;
}

/** Why a read was refused. */
export type AuditBlocked = "forbidden" | "step-up";

/** A log from `useAuditLog`, for `UiAuditLog`. */
export interface AuditLog {
  list: List<AuditEntry>;
  /** Fetch the next, older page under the shown entries. */
  loadMore: () => Promise<void>;
  /** True when the adapter returned a `next` cursor. */
  hasMore: ComputedRef<boolean>;
  /** True while `loadMore` runs. */
  loadingMore: Ref<boolean>;
  /** True while the newest page loads again; `loadMore` does nothing then. */
  reloading: Ref<boolean>;
  /** Load from the newest entry again, keeping the filters. */
  reload: () => Promise<void>;
  /** Set when the last fetch was refused (see `classifyError`); the rows are empty then. */
  blocked: ComputedRef<AuditBlocked | undefined>;
  /** Filter on one value (an actor id, an action key, an entity type, or an item id with `entityIdFilter`), as a click on a cell does. */
  filterBy: (key: AuditFacetKey | "entityId", value: string) => void;
  /** The shown rows as CSV text (the columns the table shows). */
  csv: () => string;
  /** The entry's time as text in the log's zone. */
  formatTime: (at: string) => string;
  actionLabel: (action: string) => string;
  entityTypeLabel: (type: string) => string;
  /** The item's link, or undefined. */
  href: (entry: AuditEntry) => string | undefined;
}

const KEYS: readonly AuditFacetKey[] = ["actor", "action", "entityType"];
const RANGE = "at";
const ENTITY_ID = "entityId";
const OWN_KEYS: ReadonlySet<string> = new Set([...KEYS, RANGE, ENTITY_ID]);

interface Labels {
  formatTime: (at: string) => string;
  actionLabel: (action: string) => string;
  entityTypeLabel: (type: string) => string;
}

function labelOf(labels: AuditLabels | undefined, key: string): string {
  if (labels === undefined) return key;
  if (typeof labels === "function") return labels(key);
  return labels[key] ?? key;
}

function perKey(source: Readonly<Record<string, string[]>> | undefined): Record<AuditFacetKey, readonly string[]> {
  return { actor: source?.actor ?? [], action: source?.action ?? [], entityType: source?.entityType ?? [] };
}

function labelsOf(adapter: AuditLogAdapter, options: AuditLogOptions): Labels {
  const timeFormat = new Intl.DateTimeFormat(options.locale, {
    dateStyle: "medium",
    timeStyle: "short",
    ...(options.timeZone === undefined ? {} : { timeZone: options.timeZone }),
  });
  return {
    formatTime: (at) => {
      const date = new Date(at);
      return Number.isNaN(date.getTime()) ? at : timeFormat.format(date);
    },
    actionLabel: (action) => labelOf(adapter.actionLabel, action),
    entityTypeLabel: (type) => labelOf(adapter.entityTypeLabel, type),
  };
}

/** The facet filters' options and counts, from the pages the adapter returned. */
function facetStore(labels: Labels) {
  const lists = shallowRef<Partial<Record<AuditFacetKey, readonly AuditFacet[]>>>({});
  const loaded = ref(false);
  // Labels seen so far, so a chosen option keeps its text when the newest facets no longer list it.
  const known: Record<AuditFacetKey, Map<string, string>> = { actor: new Map(), action: new Map(), entityType: new Map() };
  const fallback = (key: AuditFacetKey, value: string): string =>
    key === "action" ? labels.actionLabel(value) : key === "entityType" ? labels.entityTypeLabel(value) : value;
  return {
    loaded,
    counts: computed<FacetCounts>(() =>
      Object.fromEntries(KEYS.map((key) => [key, Object.fromEntries((lists.value[key] ?? []).map((facet) => [facet.value, facet.count]))])),
    ),
    /** The adapter's options plus any chosen value they left out. */
    optionsOf: (key: AuditFacetKey, chosen: readonly string[]): FilterOption[] => {
      const values = new Set([...(lists.value[key] ?? []).map((facet) => facet.value), ...chosen]);
      return [...values].map((value) => ({ value, label: known[key].get(value) ?? fallback(key, value) }));
    },
    remember: (page: AuditLogPage): void => {
      for (const row of page.rows) known.actor.set(row.actor.id, row.actor.label);
      for (const key of KEYS) {
        for (const facet of page.facets?.[key] ?? []) if (facet.label !== undefined) known[key].set(facet.value, facet.label);
      }
      if (page.facets !== undefined) lists.value = { ...lists.value, ...page.facets };
      loaded.value = true;
    },
  };
}

function definitionOf(text: ShellText, labels: Labels, options: AuditLogOptions & { filters: ListFilter[] }): ListDefinition<AuditEntry> {
  return {
    filters: options.filters,
    id: options.id ?? "audit-log",
    rowId: (row) => row.id,
    pageSize: options.pageSize ?? 50,
    // The details disclosure lives in table rows, so a phone keeps the table (it scrolls sideways) rather than cards.
    phoneCards: false,
    ...(options.urlPrefix === undefined ? {} : { urlPrefix: options.urlPrefix }),
    ...(options.timeZone === undefined ? {} : { timeZone: options.timeZone }),
    ...(options.weekStart === undefined ? {} : { weekStart: options.weekStart }),
    columns: [
      { key: "at", label: text.auditTime, pinned: true, value: (row) => labels.formatTime(row.at) },
      { key: "actor", label: text.auditActor, value: (row) => row.actor.label },
      { key: "action", label: text.auditAction, value: (row) => labels.actionLabel(row.action) },
      { key: "entity", label: text.auditEntity, value: (row) => `${labels.entityTypeLabel(row.entity.type)}: ${row.entity.label}` },
      ...(options.columns ?? []).map((key) =>
        key === "outcome"
          ? { key, label: text.auditOutcome, value: (row: AuditEntry) => row.outcome ?? "" }
          : { key, label: text.auditAddress, value: (row: AuditEntry) => row.address ?? "" },
      ),
    ],
  };
}

function requestOf(query: ListQuery, options: AuditLogOptions, cursor: string | null): AuditLogRequest {
  const range = query.filters[RANGE]?.[0];
  const week = options.weekStart === undefined ? {} : { weekStart: options.weekStart };
  const days = range === undefined ? undefined : resolveDateRange(range, { today: todayIn(options.timeZone), ...week });
  const entityId = query.filters[ENTITY_ID]?.[0];
  const extra = Object.fromEntries(
    Object.entries(query.filters).filter(([key, values]) => !OWN_KEYS.has(key) && values.length > 0),
  );
  return {
    q: query.q,
    filters: perKey(query.filters),
    exclude: perKey(query.exclude),
    ...(entityId === undefined || entityId === "" ? {} : { entityId }),
    ...(Object.keys(extra).length === 0 ? {} : { extra }),
    ...(days === undefined ? {} : { from: days.from, to: days.to }),
    cursor,
    limit: options.pageSize ?? 50,
  };
}

/** Rows over cursor pages; each new query or reload gets a number, and an answer to an older one is dropped. */
function pager(fetchPage: (cursor: string | null) => Promise<AuditLogPage>, remember: (page: AuditLogPage) => void) {
  const rows = shallowRef<readonly AuditEntry[]>([]);
  const loading = ref(false);
  const loadingMore = ref(false);
  const error = ref<unknown>(null);
  const next = ref<string | null>(null);
  let generation = 0;
  const take = async (cursor: string | null, done: (page: AuditLogPage) => void, failed: (failure: unknown) => void): Promise<void> => {
    const mine = generation;
    try {
      const page = await fetchPage(cursor);
      if (mine !== generation) return;
      remember(page);
      next.value = page.next;
      done(page);
    } catch (failure: unknown) {
      if (mine === generation) failed(failure);
    }
  };
  const reload = async (): Promise<void> => {
    generation += 1;
    const mine = generation;
    loading.value = true;
    // An older page still on its way belongs to the old query: it is dropped, and must not hold the new one back.
    loadingMore.value = false;
    error.value = null;
    await take(null, (page) => (rows.value = page.rows), (failure) => {
      error.value = failure;
      rows.value = [];
      next.value = null;
    });
    if (mine === generation) loading.value = false;
  };
  const loadMore = async (): Promise<void> => {
    // While a new query loads, `next` is still the cursor of the old one.
    if (next.value === null || loading.value || loadingMore.value) return;
    const mine = generation;
    loadingMore.value = true;
    await take(next.value, (page) => (rows.value = [...rows.value, ...page.rows]), (failure) => ((error.value = failure), (rows.value = []), (next.value = null)));
    if (mine === generation) loadingMore.value = false;
  };
  return { rows, loading, loadingMore, error, next, reload, loadMore };
}

/**
 * The state of an activity log fed by an app adapter: a `useList` over cursor pages, with actor, action, item type
 * and time range filters whose options and counts come from the adapter's facets. Call it in `setup` (it reads the
 * shell texts and the route) and pass the result to `UiAuditLog`.
 */
export function useAuditLog(adapter: AuditLogAdapter, options: AuditLogOptions = {}): AuditLog {
  const text = useShellText();
  const labels = labelsOf(adapter, options);
  const facets = facetStore(labels);
  // Facet filters start without options, so values from a shared link are kept rather than dropped as unknown;
  // the first page fills them.
  const names: Record<AuditFacetKey, string> = { actor: text.auditActor, action: text.auditAction, entityType: text.auditEntityType };
  const facetFilters = KEYS.map((key) => ({ key, filter: reactive<ListFilter>({ key, label: names[key], kind: "multi", facet: true }) }));
  const filters: ListFilter[] = [
    ...facetFilters.map(({ filter }) => filter),
    { key: RANGE, label: text.auditTime, kind: "date-range" as const },
    ...(options.entityIdFilter === true ? [{ key: ENTITY_ID, label: text.auditEntityId, kind: "text" as const }] : []),
    ...(options.extraFilters ?? []),
  ];
  const definition = definitionOf(text, labels, { ...options, filters });
  let query: ListQuery | undefined;
  const pages = pager((cursor) => adapter.fetch(requestOf(query ?? { page: 1, q: "", sort: null, filters: {} }, options, cursor)), facets.remember);
  const total = computed(() => pages.rows.value.length + (pages.next.value === null ? 0 : 1));
  const list = useList(definition, { rows: pages.rows, total, loading: pages.loading, error: pages.error, facets: facets.counts }, { refresh: pages.reload });
  query = list.query;
  watchEffect(() => {
    if (!facets.loaded.value) return;
    for (const { key, filter } of facetFilters) {
      filter.options = facets.optionsOf(key, [...(list.query.filters[key] ?? []), ...(list.query.exclude?.[key] ?? [])]);
    }
  });
  watch(() => JSON.stringify([list.query.q, list.query.filters, list.query.exclude ?? {}]), () => void pages.reload(), { immediate: true });
  const blocked = computed(() => (pages.error.value === null ? undefined : options.classifyError?.(pages.error.value)));
  return {
    list,
    blocked,
    filterBy: (key, value) => list.setFilter(key, [value]),
    csv: () => toCsv(definition.columns, pages.rows.value),
    loadMore: pages.loadMore,
    hasMore: computed(() => pages.next.value !== null),
    loadingMore: pages.loadingMore,
    reloading: pages.loading,
    reload: pages.reload,
    ...labels,
    href: (entry) => adapter.itemHref?.(entry.entity.type, entry.entity.id),
  };
}
