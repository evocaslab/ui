/**
 * The top rows of a list for a dashboard widget (`UiListWidget`'s `list`), from the page's own `defineList`. It knows
 * neither the address nor what the page remembers, and imports nothing of `useList` or `UiListView`: a dashboard must
 * not load the whole engine (tests/entryPoints.test.ts, entry "list widget").
 */
import { computed, toValue, watch, type ComputedRef, type MaybeRefOrGetter } from "vue";
import type { LocationQuery } from "vue-router";

import { shownValues } from "./clientQuery";
import { loadFilterOptions } from "./filterOptions";
import { columnLabel, type ListColumn, type ListDefinition, type ListQuery } from "./listDefinition";
import { activeFilters, cleanQuery, emptyQuery, isListUrlKey, listUrlKey, OPEN_VIEW_KEY, queryFromUrl, queryToUrl, SHARED_VIEW_KEY, type ActiveFilter } from "./listQuery";
import type { ListStatus } from "./listSource";
import { describeDateRange, useListText } from "./listText";
import { logTechnical } from "./userError";
import { useWidgetLoads, type ListWidgetSource } from "./widgetLoads";

export type { ListWidgetSource } from "./widgetLoads";

const DEFAULT_TOP = 5;
const MAX_TOP = 10;
const MAX_COLUMNS = 3;
const QUERY_PARTS = ["q", "qIn", "sort", "then", "filters", "exclude"] as const;

/** What narrows and orders a widget's rows; a part left out is "no search", "no filter" and the definition's sort. */
export type ListWidgetQuery = Partial<Pick<ListQuery, (typeof QUERY_PARTS)[number]>>;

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
  /** `url` over the query of the page's route: the list's own keys in it (another filter, a page, a view) are dropped. */
  pageQuery: (query: LocationQuery) => LocationQuery;
  /** Load again, for a dashboard's one refresh control; never throws. */
  refresh: () => Promise<void>;
}

function clampTop(value: number | undefined): number {
  return value === undefined || Number.isNaN(value) ? DEFAULT_TOP : Math.min(MAX_TOP, Math.max(0, Math.floor(value)));
}

/**
 * The query as the page will read it from the link: what the page would drop or rename, the widget does too. Only the
 * widget's parts are taken, since a page's whole `ListQuery` fits the type too and would bring its page number.
 */
function pageQuery<R>(definition: ListDefinition<R>, query: ListWidgetQuery): ListQuery {
  const given = Object.fromEntries(QUERY_PARTS.flatMap((part) => (query[part] === undefined ? [] : [[part, query[part]]])));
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

/** The address of the full page: `url` is the widget's query, `pageQuery` puts it over the query of the page's route. */
function pageLink<R>(definition: ListDefinition<R>, query: ComputedRef<ListQuery>): Pick<ListWidget, "url" | "pageQuery"> {
  const url = computed(() => pageUrl(definition, query.value));
  const views = [SHARED_VIEW_KEY, OPEN_VIEW_KEY].map((name) => listUrlKey(definition, name));
  const isOwn = (name: string): boolean => views.includes(name) || isListUrlKey(definition, name);
  return { url, pageQuery: (given) => ({ ...Object.fromEntries(Object.entries(given).filter(([name]) => !isOwn(name))), ...url.value }) };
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
  const { busy, current, error, refresh, updatedAt } = useWidgetLoads(source, computed(() => JSON.stringify(narrowed.value)), options.refresh);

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
  const counted = computed(() => (source.total?.value ?? 0) > 0);
  const filled = computed(() => current.value && (rows.value.length > 0 || (top.value === 0 && counted.value)));
  const status = computed<ListStatus>(() => {
    if (filled.value) return "ready";
    if (busy.value) return "loading";
    if (failed.value) return "error";
    if (!current.value) return "loading";
    // With no room for rows, or none given, the count says it.
    return top.value === 0 || counted.value ? "ready" : "empty";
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
    ...pageLink(definition, narrowed),
    refresh,
  };
}
