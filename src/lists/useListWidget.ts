/**
 * The top rows of a list for a dashboard widget (`UiListWidget`'s `list`), from the page's own `defineList`. It knows
 * neither the address nor what the page remembers, and imports nothing of `useList` or `UiListView`: a dashboard must
 * not load the whole engine (tests/entryPoints.test.ts, entry "list widget").
 */
import { computed, nextTick, ref, shallowRef, toValue, watch, type ComputedRef, type MaybeRefOrGetter, type Ref } from "vue";

import { shownValues } from "./clientQuery";
import { loadFilterOptions } from "./filterOptions";
import { columnLabel, type ListColumn, type ListDefinition, type ListQuery } from "./listDefinition";
import { activeFilters, cleanQuery, emptyQuery, listUrlKey, queryFromUrl, queryToUrl, type ActiveFilter } from "./listQuery";
import type { ListRowsSource, ListStatus } from "./listSource";
import { describeDateRange, useListText } from "./listText";
import { logTechnical } from "./userError";

const DEFAULT_TOP = 5;
const MAX_TOP = 10;
const MAX_COLUMNS = 3;

/** What narrows and orders a widget's rows; a part left out is "no search", "no filter" and the definition's sort. */
export type ListWidgetQuery = Partial<Pick<ListQuery, "q" | "qIn" | "sort" | "then" | "filters" | "exclude">>;

export interface ListWidgetSource<R> extends ListRowsSource<R> {
  /**
   * When the rows were loaded, from a data layer that knows (a cache may hand over older rows); null while unknown.
   * Absent: the widget notes the time of each load it sees end.
   */
  updatedAt?: Ref<Date | number | null>;
}

export interface UseListWidgetOptions<R> {
  /** The widget's filters, search and sort; a ref or getter when the dashboard changes them. */
  query?: MaybeRefOrGetter<ListWidgetQuery>;
  /** Rows shown: 5 by default, 10 at most; 0 shows only the count and the link. */
  top?: MaybeRefOrGetter<number | undefined>;
  /**
   * The app's rows and request state. A function gets the query to ask for, so the request cannot differ from the
   * filters the widget names and links to: `query.value.size` is the number of rows (0: only the total is needed).
   */
  source: ListWidgetSource<R> | ((query: ComputedRef<ListQuery>) => ListWidgetSource<R>);
  /** Load the rows again (the app's refetch; a promise is awaited): Retry and `refresh` call it. */
  refresh?: () => unknown;
}

/** A row as the widget shows it: its name, then at most two more fields. */
export interface ListWidgetRow {
  id: string;
  name: string;
  /** The row's own page (`definition.rowHref`). */
  href: string | undefined;
  fields: { key: string; label: string; text: string }[];
}

export interface ListWidget {
  top: ComputedRef<number>;
  rows: ComputedRef<ListWidgetRow[]>;
  /** Rows matching the query over all pages; undefined while unknown (loading, or a source without `total`). */
  total: ComputedRef<number | undefined>;
  status: ComputedRef<ListStatus>;
  /** The filters and search in words. */
  active: ComputedRef<ActiveFilter[]>;
  error: ComputedRef<unknown>;
  /** The last refresh failed and the rows on screen are the ones from before it. */
  stale: ComputedRef<boolean>;
  refreshing: ComputedRef<boolean>;
  updatedAt: ComputedRef<Date | null>;
  /** The full page's URL query for the same filter and sort (`queryToUrl`). */
  url: ComputedRef<Record<string, string>>;
  /** Load again, for a dashboard's one refresh control; never throws. */
  refresh: () => Promise<void>;
}

function clampTop(value: number | undefined): number {
  return value === undefined || Number.isNaN(value) ? DEFAULT_TOP : Math.min(MAX_TOP, Math.max(0, Math.floor(value)));
}

/** The query as the page will read it from the link: what the page would drop or rename, the widget does too. */
function pageQuery<R>(definition: ListDefinition<R>, query: ListWidgetQuery): ListQuery {
  const given = Object.fromEntries(Object.entries(query).filter(([, part]) => part !== undefined));
  const asked = cleanQuery(definition, { ...emptyQuery(definition), ...given }).query;
  return queryFromUrl(definition, queryToUrl(definition, asked));
}

/**
 * `queryToUrl` of the query. Without a filter, search or sort in it the page would open on its first-visit filters or
 * the user's default view, so the sort is then written although it is the default.
 */
function pageUrl<R>(definition: ListDefinition<R>, query: ListQuery): Record<string, string> {
  const url = queryToUrl(definition, query);
  if (Object.keys(url).length > 0) return url;
  const { defaultSort: _, ...unsorted } = definition;
  const sorted = queryToUrl(unsorted, query);
  return Object.keys(sorted).length > 0 ? sorted : { [listUrlKey(definition, "sort")]: "" };
}

function widgetColumns<R>(definition: ListDefinition<R>): ListColumn<R>[] {
  const named = (definition.widget?.columns ?? []).flatMap((key) => definition.columns.find((column) => column.key === key) ?? []);
  if (named.length > 0) return named.slice(0, MAX_COLUMNS);
  const first = definition.columns.find((column) => column.pinned === true) ?? definition.columns[0];
  const second = definition.columns.find((column) => column !== first && column.visible !== false);
  return [first, second].flatMap((column) => column ?? []);
}

/** The filters in words; a date range reads "Last 7 days", not its token. Filters with loaded options load them. */
function activeWords<R>(definition: ListDefinition<R>, query: ComputedRef<ListQuery>): ComputedRef<ActiveFilter[]> {
  const text = useListText();
  watch(
    query,
    ({ filters, exclude }) => {
      for (const filter of definition.filters ?? []) {
        if (filters[filter.key] !== undefined || exclude?.[filter.key] !== undefined) void loadFilterOptions(filter);
      }
    },
    { immediate: true },
  );
  return computed(() =>
    activeFilters(definition, query.value, { search: text.search, not: text.filterNot, none: text.filterNone }).map((chip) => {
      const isRange = definition.filters?.some((filter) => filter.key === chip.key && filter.kind === "date-range") === true;
      return isRange ? { ...chip, text: (query.value.filters[chip.key] ?? []).map((token) => describeDateRange(token, text)).join(", ") } : chip;
    }),
  );
}

type Loads = Pick<ListWidget, "error" | "refresh" | "updatedAt"> & { busy: ComputedRef<boolean>; current: Ref<boolean> };

/**
 * The request state. `current` is false from a change of the query until rows for it arrive: a data layer often keeps
 * the old rows on screen meanwhile, and under the new filter's name they would be a wrong answer.
 */
function useLoads(source: ListWidgetSource<unknown>, key: () => string, refetch: (() => unknown) | undefined): Loads {
  const running = ref(false);
  const current = ref(true);
  const loadedAt = shallowRef<Date | null>(null);
  const refreshError = shallowRef<unknown>(null);
  const loading = (): boolean => source.loading?.value === true;
  const error = computed(() => source.error?.value ?? refreshError.value);

  function settle(): void {
    if (loading() || (source.error?.value ?? null) !== null) return;
    refreshError.value = null;
    current.value = true;
    loadedAt.value = new Date();
  }
  watch(loading, (now) => {
    if (!now) settle();
  });
  // Without a request state the rows are the app's own and always belong to the query.
  if (source.loading !== undefined) {
    watch(key, async () => {
      current.value = false;
      await nextTick();
      // Nothing was asked: the rows came from a cache.
      if (!loading() && (source.error?.value ?? null) === null) current.value = true;
    });
  }

  async function refresh(): Promise<void> {
    if (running.value || refetch === undefined) return;
    running.value = true;
    try {
      await refetch();
      await nextTick();
      settle();
    } catch (failure) {
      refreshError.value = failure ?? "";
    } finally {
      running.value = false;
    }
  }

  const updatedAt = computed(() => {
    const at = source.updatedAt === undefined ? loadedAt.value : source.updatedAt.value;
    return typeof at === "number" ? new Date(at) : at;
  });
  return { busy: computed(() => running.value || loading()), current, error, refresh, updatedAt };
}

/**
 * The top rows of a list for `UiListWidget`, drawn from the same definition as the full page:
 * `useListWidget(inboxList, { query: { filters: { state: ["open"] } }, top: 5, source, refresh })`. The widget's
 * filters, sort, total and link are one query. It never reads or writes the address, and has no timer: a dashboard
 * calls `refresh` of its widgets from one control.
 */
export function useListWidget<R>(definition: ListDefinition<R>, options: UseListWidgetOptions<R>): ListWidget {
  const top = computed(() => clampTop(toValue(options.top)));
  const narrowed = computed(() => pageQuery(definition, toValue(options.query) ?? {}));
  const request = computed<ListQuery>(() => ({ ...narrowed.value, size: top.value }));
  const source = typeof options.source === "function" ? options.source(request) : options.source;
  const { busy, current, error, refresh, updatedAt } = useLoads(source, () => JSON.stringify(narrowed.value), options.refresh);

  const columns = widgetColumns(definition);
  const textOf = (row: R, column: ListColumn<R> | undefined): string => (column === undefined ? "" : shownValues(definition, row, column.key).join(", "));
  const rows = computed(() =>
    source.rows.value.slice(0, top.value).map((row): ListWidgetRow => {
      const id = definition.rowId(row);
      const fields = columns.slice(1).map((column) => ({ key: column.key, label: columnLabel(column), text: textOf(row, column) }));
      return { id, name: textOf(row, columns[0]) || id, href: definition.rowHref?.(row), fields: fields.filter((field) => field.text !== "") };
    }),
  );

  const failed = computed(() => error.value !== null && error.value !== undefined);
  const filled = computed(() => current.value && (rows.value.length > 0 || (source.total?.value ?? 0) > 0));
  const status = computed<ListStatus>(() => {
    if (filled.value) return "ready";
    if (busy.value) return "loading";
    if (failed.value) return "error";
    if (!current.value) return "loading";
    // With no room for rows the count says it: 0.
    return top.value === 0 ? "ready" : "empty";
  });
  const stale = computed(() => filled.value && failed.value);
  watch(
    () => (stale.value ? error.value : null),
    (failure) => logTechnical(failure, "list widget could not be refreshed"),
  );

  return {
    top,
    rows,
    total: computed(() => (status.value === "loading" || status.value === "error" ? undefined : source.total?.value)),
    status,
    active: activeWords(definition, narrowed),
    error,
    stale,
    refreshing: computed(() => filled.value && busy.value),
    updatedAt,
    url: computed(() => pageUrl(definition, narrowed.value)),
    refresh,
  };
}
