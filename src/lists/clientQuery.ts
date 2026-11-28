/**
 * A `ListQuery` over rows the page already holds: the search, filter and sort rules the client-side helpers share
 * (`applyListQuery`, `listOptionsOf`, `facetCounts`, `quickFilterCounts`), so they never disagree with each other.
 */
import { NONE_VALUE, type FilterOption, type ListColumn, type ListDefinition, type ListFilter, type ListQuery } from "./listDefinition";

function columnOf<R>(definition: ListDefinition<R>, key: string): ListColumn<R> | undefined {
  return definition.columns.find((candidate) => candidate.key === key);
}

/** The row's raw field under `key`; rows are plain records keyed by column. */
function rawOf<R>(row: R, key: string): unknown {
  return (row as Record<string, unknown>)[key]; // reason: rows are plain records keyed by column
}

function rawStrings(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map(String);
  return raw === undefined || raw === null ? [] : [String(raw)];
}

/** The texts a cell shows (and the search reads): the column's `value`, else the raw field (each item of an array). */
export function shownValues<R>(definition: ListDefinition<R>, row: R, key: string): string[] {
  const column = columnOf(definition, key);
  if (column?.value !== undefined) return [column.value(row)];
  return rawStrings(rawOf(row, key));
}

/** The values a filter compares and a facet counts: the column's `filterValue`, else what the cell shows. */
export function cellFilterValues<R>(definition: ListDefinition<R>, row: R, key: string): string[] {
  const column = columnOf(definition, key);
  if (column?.filterValue !== undefined) {
    const value = column.filterValue(row);
    return typeof value === "string" ? [value] : [...value];
  }
  return shownValues(definition, row, key);
}

/** The values a filter compares: the cell's, or `NONE_VALUE` for an empty cell of a filter with `none`. */
export function filterValues<R>(definition: ListDefinition<R>, row: R, filter: ListFilter): string[] {
  const values = cellFilterValues(definition, row, filter.key);
  if (filter.none !== true) return values;
  const filled = values.filter((value) => value !== "");
  return filled.length > 0 ? filled : [NONE_VALUE];
}

/** Whether a row passes one filter of the query (is and is not); a date-range filter always passes here. */
export function matches<R>(definition: ListDefinition<R>, row: R, rule: { filter: ListFilter; query: ListQuery }): boolean {
  const { filter, query } = rule;
  const chosen = query.filters[filter.key] ?? [];
  const not = query.exclude?.[filter.key] ?? [];
  if (chosen.length === 0 && not.length === 0) return true;
  const values = filterValues(definition, row, filter);
  if (filter.kind === "text") return values.some((value) => value.toLowerCase().includes((chosen[0] ?? "").toLowerCase()));
  if (filter.kind === "date-range") return true; // reason: a token needs the app's calendar; never counted here
  if (filter.kind === "bool") return values.some((value) => value !== "" && value !== "0" && value !== "false");
  const isOk = chosen.length === 0 || values.some((value) => chosen.includes(value));
  return isOk && !values.some((value) => not.includes(value));
}

/** Whether a row holds the search (case-insensitive) in a shown cell: in `query.qIn`'s field only when it is set. */
export function inSearch<R>(definition: ListDefinition<R>, row: R, query: ListQuery): boolean {
  const search = query.q.trim().toLowerCase();
  if (search === "") return true;
  const keys = query.qIn === undefined ? definition.columns.map((column) => column.key) : [query.qIn];
  return keys.some((key) => shownValues(definition, row, key).some((value) => value.toLowerCase().includes(search)));
}

/** Whether a row holds the search and passes every filter of the definition. */
export function matchesQuery<R>(definition: ListDefinition<R>, row: R, query: ListQuery): boolean {
  return inSearch(definition, row, query) && (definition.filters ?? []).every((filter) => matches(definition, row, { filter, query }));
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** What a column sorts by: its `sortValue`, else its shown `value`, else the raw field (a number stays a number). */
function sortKeyOf<R>(column: ListColumn<R>, row: R): string | number {
  if (column.sortValue !== undefined) return column.sortValue(row);
  if (column.value !== undefined) return column.value(row);
  const raw = rawOf(row, column.key);
  if (typeof raw === "number") return raw;
  return raw === undefined || raw === null ? "" : String(raw);
}

function compareKeys(left: string | number, right: string | number): number {
  if (typeof left === "number" && typeof right === "number") return left - right;
  return collator.compare(String(left), String(right));
}

/** Rows matching a query: the rows of the asked range and how many match in all. */
export interface AppliedQuery<R> {
  /** The matching rows of the range, sorted. */
  rows: R[];
  /** Rows matching the search and filters over all pages. */
  total: number;
}

/**
 * Every row matching the query's search and filters, sorted by its sort levels (the rules of `applyListQuery`), not
 * paged: for an export, or a page cut by `list.range`.
 */
export function matchingRows<R>(rows: readonly R[], definition: ListDefinition<R>, query: ListQuery): R[] {
  const levels = [...(query.sort === null ? [] : [query.sort]), ...(query.then ?? [])].flatMap((level) => {
    const column = columnOf(definition, level.key);
    return column === undefined ? [] : [{ column, sign: level.direction === "desc" ? -1 : 1 }];
  });
  const keyed = rows
    .filter((row) => matchesQuery(definition, row, query))
    .map((row) => ({ row, keys: levels.map((level) => sortKeyOf(level.column, row)) }));
  // Array sort is stable: rows that tie on every level keep their own order.
  keyed.sort((a, b) => {
    for (const [index, level] of levels.entries()) {
      const order = compareKeys(a.keys[index] ?? "", b.keys[index] ?? "");
      if (order !== 0) return order * level.sign;
    }
    return 0;
  });
  return keyed.map((entry) => entry.row);
}

/**
 * Apply a list query to rows the page already holds: the search (`q`, limited to `qIn`), every filter (is, is not,
 * `none`; a date-range filter is not applied), the sort levels (`sort`, then `then`; by each column's `sortValue`,
 * else its shown `value`; numbers and ISO dates compare naturally, text by the locale with numbers in order) and the
 * page (`query.page` at `query.size ?? definition.pageSize ?? 25` rows). A sort key that names no column (a named
 * order of `definition.sorts`) keeps the rows' own order. `useClientList` wires it to a list.
 */
export function applyListQuery<R>(rows: readonly R[], definition: ListDefinition<R>, query: ListQuery): AppliedQuery<R> {
  const matching = matchingRows(rows, definition, query);
  const size = query.size ?? definition.pageSize ?? 25;
  const offset = (Math.max(1, query.page) - 1) * size;
  return { rows: matching.slice(offset, offset + size), total: matching.length };
}

/**
 * The distinct values of a column over the rows, as filter options sorted by label: the value is what a filter
 * compares (`filterValue`, else the shown text), the label what the cell shows (for a one-valued `filterValue` the
 * row's `value`). Empty values are left out (a filter with `none` offers its own "none" option).
 */
export function listOptionsOf<R>(rows: readonly R[], definition: ListDefinition<R>, key: string): FilterOption[] {
  const column = columnOf(definition, key);
  const labels = new Map<string, string>();
  for (const row of rows) {
    const values = cellFilterValues(definition, row, key);
    const shown = column?.filterValue !== undefined && column.value !== undefined && values.length === 1 ? column.value(row) : undefined;
    for (const value of values) {
      if (value !== "" && !labels.has(value)) labels.set(value, shown ?? value);
    }
  }
  return [...labels].map(([value, label]) => ({ value, label })).sort((a, b) => collator.compare(a.label, b.label));
}
