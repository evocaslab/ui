import type { LocationQuery } from "vue-router";

import { NONE_VALUE, type ListDefinition, type ListFilter, type ListQuery, type SortDirection } from "./listDefinition";
import { filterOptions, optionsPending } from "./filterOptions";
import { viewAllowed, type ViewMode } from "./listPrefs";
import { isDateRangeToken } from "./relativeDates";
import { UserFacingError } from "./userError";

const FILTER_PREFIX = "f.";
const NOT_SUFFIX = "_not";
/** The URL key of a shared link that names the saved view it was copied from. */
export const SHARED_VIEW_KEY = "sv";

/** The URL key that opens the list on a saved view of this user (a view pin), unlike a shared link's `sv`. */
export const OPEN_VIEW_KEY = "ov";

/** The URL keys of a list besides search and its filters (the saved-view names belong to `useListViews`). */
const LIST_KEYS = ["page", "qin", "sort", "group"];

/** The unprefixed URL key for the search query; default `"q"`. */
export function searchKeyOf<R>(definition: ListDefinition<R>): string {
  return definition.searchKey ?? "q";
}

/** A list URL key with the definition's `urlPrefix` in front (`inv.page`); without the option the key itself. */
export function listUrlKey<R>(definition: ListDefinition<R>, name: string): string {
  return (definition.urlPrefix ?? "") + name;
}

function prefixOf<R>(definition: ListDefinition<R>): string {
  return listUrlKey(definition, definition.urlFilterPrefix ?? FILTER_PREFIX);
}

/** The URL key of the `urlView` layout, prefixed; undefined without the option. */
function viewKey<R>(definition: ListDefinition<R>): string | undefined {
  const key = definition.urlView?.key;
  return key === undefined ? undefined : listUrlKey(definition, key);
}

/** Whether a URL key holds one of the definition's filters (`f.<key>` or `f.<key>_not`, with its prefix). */
export function isFilterUrlKey<R>(definition: ListDefinition<R>, key: string): boolean {
  const prefix = prefixOf(definition);
  if (!key.startsWith(prefix)) return false;
  const rest = key.slice(prefix.length);
  const name = rest.endsWith(NOT_SUFFIX) ? rest.slice(0, -NOT_SUFFIX.length) : rest;
  return (definition.filters ?? []).some((filter) => filter.key === rest || filter.key === name);
}

/** Whether `queryFromUrl` / `queryToUrl` own a URL key; the page's other keys (`view`, `tab`) are not touched. */
export function isListUrlKey<R>(definition: ListDefinition<R>, key: string): boolean {
  return (
    key === listUrlKey(definition, searchKeyOf(definition)) ||
    LIST_KEYS.some((name) => key === listUrlKey(definition, name)) ||
    (key === listUrlKey(definition, "size") && definition.urlPageSize === true) ||
    key === viewKey(definition) ||
    isFilterUrlKey(definition, key)
  );
}

/** The `definition.urlView` key's layout when the list can show it; undefined without the option or for any other value. */
function viewFromUrl<R>(definition: ListDefinition<R>, url: LocationQuery): ViewMode | undefined {
  const key = viewKey(definition);
  if (key === undefined) return undefined;
  const raw = first(url[key]);
  return viewAllowed(definition, raw) ? raw : undefined;
}

/** `{ [urlView.key]: view }` for the URL when the definition keeps the layout there and the query has one. */
function viewToUrl<R>(definition: ListDefinition<R>, query: ListQuery): Record<string, string> {
  const key = viewKey(definition);
  return key !== undefined && viewAllowed(definition, query.view) ? { [key]: query.view } : {};
}

/** `size=` as one of the definition's page sizes; undefined without `urlPageSize` or for any other value. */
function sizeFromUrl<R>(definition: ListDefinition<R>, raw: string): number | undefined {
  if (definition.urlPageSize !== true) return undefined;
  const size = Number(raw);
  const sizes = definition.pageSizes ?? [definition.pageSize ?? 25];
  return raw !== "" && sizes.includes(size) ? size : undefined;
}

/** `{ size }` for the URL when the definition keeps the page size there and the query has one. */
function sizeToUrl<R>(definition: ListDefinition<R>, query: ListQuery): Record<string, string> {
  return definition.urlPageSize === true && query.size !== undefined ? { [listUrlKey(definition, "size")]: String(query.size) } : {};
}

function first(value: LocationQuery[string] | undefined): string {
  const one = Array.isArray(value) ? value[0] : value;
  return typeof one === "string" ? one : "";
}

/** The query a definition starts from: first page, no search, the default sort, no filters. */
/** The option values a URL may carry for a filter, plus `NONE_VALUE` with `none`; undefined when any value goes. */
function allowedValues(filter: ListFilter): string[] | undefined {
  const values = filterOptions(filter)?.map((option) => option.value);
  return values !== undefined && filter.none === true ? [...values, NONE_VALUE] : values;
}

export function emptyQuery<R>(definition: ListDefinition<R>): ListQuery {
  const query: ListQuery = { page: 1, q: "", sort: definition.defaultSort ? { ...definition.defaultSort } : null, filters: {} };
  const group = groupField(definition, definition.defaultGroup);
  if (group !== undefined) query.group = group;
  return query;
}

/** The app's first-visit query: `emptyQuery` with `definition.defaultQuery` (search, filters, exclusions) over it. */
export function defaultListQuery<R>(definition: ListDefinition<R>): ListQuery {
  const base = emptyQuery(definition);
  const preset = definition.defaultQuery;
  if (preset === undefined) return base;
  return {
    ...base,
    q: preset.q ?? "",
    filters: structuredClone(preset.filters ?? {}),
    exclude: preset.exclude === undefined ? undefined : structuredClone(preset.exclude),
  };
}

/** `name,-age` as sort levels: unknown or unsortable columns and repeats are dropped. */
function parseSortLevels<R>(definition: ListDefinition<R>, raw: string): { key: string; direction: SortDirection }[] {
  const levels: { key: string; direction: SortDirection }[] = [];
  for (const part of raw.split(",")) {
    const descending = part.startsWith("-");
    const key = descending ? part.slice(1) : part;
    const known = definition.columns.some((column) => column.key === key && column.sortable === true);
    if (known && !levels.some((level) => level.key === key)) levels.push({ key, direction: descending ? "desc" : "asc" });
  }
  return levels;
}

/** Whether `key` names one of the definition's named sort orders (`definition.sorts`). */
export function isNamedSort<R>(definition: ListDefinition<R>, key: string | undefined): boolean {
  return definition.sorts?.some((named) => named.key === key) === true;
}

/** Sets `sort` and `then` from the URL's `sort`: a named order, else column levels; nothing known keeps the default. */
function sortFromUrl<R>(definition: ListDefinition<R>, url: LocationQuery, query: ListQuery): void {
  const sortKey = listUrlKey(definition, "sort");
  const sort = first(url[sortKey]);
  // Always present, so Back/Forward (Object.assign) clears levels a URL no longer has.
  query.then = undefined;
  if (isNamedSort(definition, sort)) {
    query.sort = { key: sort, direction: "asc" };
  } else if (sort !== "") {
    const levels = parseSortLevels(definition, sort);
    if (levels.length > 0) {
      query.sort = levels[0] ?? null;
      query.then = levels.length > 1 ? levels.slice(1) : undefined;
    }
  } else if (url[sortKey] === "") {
    query.sort = null;
  }
}

/** The URL's `sort` for a query, or undefined when it is the default; `""` is "no sort" against a default. */
function sortToUrl<R>(definition: ListDefinition<R>, query: ListQuery): string | undefined {
  const base = definition.defaultSort;
  const sort = query.sort;
  if (sort === null) return base === undefined ? undefined : "";
  if (isNamedSort(definition, sort.key)) return sort.key === base?.key ? undefined : sort.key;
  const then = query.then ?? [];
  if (base !== undefined && sort.key === base.key && sort.direction === base.direction && then.length === 0) return undefined;
  return [sort, ...then].map((level) => (level.direction === "desc" ? "-" : "") + level.key).join(",");
}

/** `key` when it names one of the definition's `searchIn` fields, else undefined (search every field). */
function searchField<R>(definition: ListDefinition<R>, key: string | undefined): string | undefined {
  return definition.searchIn?.some((field) => field.key === key) === true ? key : undefined;
}

/** `key` when the definition offers grouping by it (`groupBy`) and it names a column, else undefined (no groups). */
export function groupField<R>(definition: ListDefinition<R>, key: string | undefined): string | undefined {
  const offered = definition.groupBy?.includes(key ?? "") === true;
  return offered && definition.columns.some((column) => column.key === key) ? key : undefined;
}

/** The URL value that turns a `defaultGroup` off. */
const NO_GROUP = "none";

/** `group=` read: `none` is no groups, a `groupBy` column is that column, anything else the definition's default. */
function groupFromUrl<R>(definition: ListDefinition<R>, raw: string): string | undefined {
  if (raw === NO_GROUP) return undefined;
  return groupField(definition, raw) ?? groupField(definition, definition.defaultGroup);
}

/** `{ group }` for the URL when the grouping differs from the default: the column, or `none` to turn a default off. */
function groupToUrl<R>(definition: ListDefinition<R>, query: ListQuery): Record<string, string> {
  const group = groupField(definition, query.group);
  if (group === groupField(definition, definition.defaultGroup)) return {};
  return { [listUrlKey(definition, "group")]: group ?? NO_GROUP };
}

/** Read the URL defensively (a hand-edited URL is untrusted): unknown keys, bad numbers and bad sorts are dropped. */
export function queryFromUrl<R>(definition: ListDefinition<R>, url: LocationQuery): ListQuery {
  const query = emptyQuery(definition);
  const at = (name: string): string => first(url[listUrlKey(definition, name)]);
  query.page = Math.max(1, Math.floor(Number(at("page"))) || 1);
  query.q = at(searchKeyOf(definition));
  // Always present, so Back/Forward clears a field the URL no longer has.
  query.qIn = searchField(definition, at("qin"));
  query.group = groupFromUrl(definition, at("group"));
  query.size = sizeFromUrl(definition, at("size"));
  query.view = viewFromUrl(definition, url);
  sortFromUrl(definition, url, query);
  const exclude: Record<string, string[]> = {};
  const prefix = prefixOf(definition);
  for (const filter of definition.filters ?? []) {
    const raw = first(url[prefix + filter.key]);
    const values = filter.kind === "multi" ? raw.split(",") : [raw];
    const allowed = allowedValues(filter);
    const kept = values.filter(
      (value) =>
        value !== "" &&
        (allowed === undefined || allowed.includes(value)) &&
        (filter.kind !== "date-range" || isDateRangeToken(value)),
    );
    if (kept.length > 0) query.filters[filter.key] = kept;
    const not = excludeFromUrl(filter, first(url[prefix + filter.key + NOT_SUFFIX])).filter((value) => !kept.includes(value));
    if (not.length > 0) exclude[filter.key] = not;
  }
  // Assigned even when empty, so a URL without `_not` clears the exclusions of the state it replaces.
  query.exclude = Object.keys(exclude).length > 0 ? exclude : undefined;
  return query;
}

/** The "is not" values of a `select` or `multi` filter from `f.<key>_not`: unknown options are ignored. */
function excludeFromUrl(filter: ListFilter, raw: string): string[] {
  if (raw === "" || (filter.kind !== "select" && filter.kind !== "multi")) return [];
  const values = raw.split(",").filter((value) => value !== "");
  // Options still loading: the values cannot be checked yet, so they are kept.
  if (optionsPending(filter)) return [...new Set(values)];
  const allowed = allowedValues(filter) ?? [];
  return [...new Set(values.filter((value) => allowed.includes(value)))];
}

/** Filter values a definition no longer accepts, by key. */
export interface DroppedFilter {
  key: string;
  values: string[];
}

function acceptsValue(filter: ListFilter | undefined, value: string): boolean {
  if (filter === undefined || value === "") return false;
  if (filter.none === true && value === NONE_VALUE) return true;
  const allowed = filterOptions(filter)?.map((option) => option.value);
  return (allowed === undefined || allowed.includes(value)) && (filter.kind !== "date-range" || isDateRangeToken(value));
}

/** A query checked against the definition: `renames` applied, unknown keys, options and date tokens split off. */
export function cleanQuery<R>(definition: ListDefinition<R>, query: ListQuery): { query: ListQuery; dropped: DroppedFilter[] } {
  const kept: Record<string, string[]> = {};
  const dropped: DroppedFilter[] = [];
  for (const [oldKey, values] of Object.entries(query.filters)) {
    const key = definition.renames?.[oldKey] ?? oldKey;
    const filter = definition.filters?.find((candidate) => candidate.key === key);
    const good = values.filter((value) => acceptsValue(filter, value));
    const bad = values.filter((value) => !good.includes(value));
    if (good.length > 0) kept[key] = [...(kept[key] ?? []), ...good];
    if (bad.length > 0) dropped.push({ key: oldKey, values: bad });
  }
  const exclude = cleanExclude(definition, query, { kept, dropped });
  return { query: { ...query, qIn: searchField(definition, query.qIn), filters: kept, exclude }, dropped };
}

function cleanExclude<R>(definition: ListDefinition<R>, query: ListQuery, result: { kept: Record<string, string[]>; dropped: DroppedFilter[] }): Record<string, string[]> | undefined {
  const { kept, dropped } = result;
  const exclude: Record<string, string[]> = {};
  for (const [oldKey, values] of Object.entries(query.exclude ?? {})) {
    const key = definition.renames?.[oldKey] ?? oldKey;
    const filter = definition.filters?.find((candidate) => candidate.key === key);
    const selectable = filter?.kind === "select" || filter?.kind === "multi";
    const good = values.filter((value) => selectable && acceptsValue(filter, value) && !(kept[key] ?? []).includes(value));
    const bad = values.filter((value) => !good.includes(value));
    if (good.length > 0) exclude[key] = [...new Set([...(exclude[key] ?? []), ...good])];
    if (bad.length > 0) dropped.push({ key: oldKey + NOT_SUFFIX, values: bad });
  }
  return Object.keys(exclude).length > 0 ? exclude : undefined;
}

/** What `cleanQuery` would leave out of this query (a removed filter key, a removed option, a bad date token). */
export function droppedFilters<R>(definition: ListDefinition<R>, query: ListQuery): DroppedFilter[] {
  return cleanQuery(definition, query).dropped;
}

/** The URL for a query; defaults are left out so the URL shows only what the user changed. */
export function queryToUrl<R>(definition: ListDefinition<R>, query: ListQuery): Record<string, string> {
  const url: Record<string, string> = {};
  const key = (name: string): string => listUrlKey(definition, name);
  if (query.page > 1) url[key("page")] = String(query.page);
  if (query.q !== "") url[key(searchKeyOf(definition))] = query.q;
  if (query.qIn !== undefined) url[key("qin")] = query.qIn;
  Object.assign(url, groupToUrl(definition, query), sizeToUrl(definition, query), viewToUrl(definition, query));
  const sort = sortToUrl(definition, query);
  if (sort !== undefined) url[key("sort")] = sort;
  const prefix = prefixOf(definition);
  for (const filter of definition.filters ?? []) {
    const values = query.filters[filter.key];
    if (values !== undefined && values.length > 0) url[prefix + filter.key] = values.join(",");
    const not = query.exclude?.[filter.key];
    if (not !== undefined && not.length > 0) url[prefix + filter.key + NOT_SUFFIX] = not.join(",");
  }
  return url;
}

/** The part of a query a saved view holds: the search, the sort (unless `savedView.sort` is false), saveable filters. */
export function savedPart<R>(definition: ListDefinition<R>, query: ListQuery): Omit<ListQuery, "page"> {
  const filters: Record<string, string[]> = {};
  const exclude: Record<string, string[]> = {};
  for (const filter of definition.filters ?? []) {
    const values = query.filters[filter.key];
    if (filter.saveable !== false && values !== undefined && values.length > 0) filters[filter.key] = [...values];
    const not = query.exclude?.[filter.key];
    if (filter.saveable !== false && not !== undefined && not.length > 0) exclude[filter.key] = [...not];
  }
  const sort = definition.savedView?.sort === false ? emptyQuery(definition).sort : query.sort;
  const then = definition.savedView?.sort === false ? [] : (query.then ?? []).map((level) => ({ ...level }));
  return {
    q: query.q,
    qIn: query.qIn,
    sort: sort === null ? null : { ...sort },
    then: then.length > 0 ? then : undefined,
    filters,
    exclude: Object.keys(exclude).length > 0 ? exclude : undefined,
  };
}

const VIEW_MAX_KEYS = 40;
const VIEW_MAX_BYTES = 4096;

/** What a saved view holds as a flat string map (`queryToUrl` without `page`), small enough for a server to keep as opaque data. */
export function viewQuery<R>(definition: ListDefinition<R>, query: ListQuery): Record<string, string> {
  // A view holds no grouping: giving the default one writes no `group` key.
  const url = queryToUrl(definition, { ...savedPart(definition, query), group: emptyQuery(definition).group, page: 1 });
  const keys = Object.keys(url).length;
  if (keys > VIEW_MAX_KEYS) throw new UserFacingError(`A saved view holds at most ${VIEW_MAX_KEYS} keys, this one has ${keys}.`);
  const bytes = new TextEncoder().encode(JSON.stringify(url)).length;
  if (bytes > VIEW_MAX_BYTES) throw new UserFacingError(`A saved view holds at most ${VIEW_MAX_BYTES} bytes, this one has ${bytes}.`);
  return url;
}

export interface ActiveFilter {
  key: string;
  /** "Status" for a filter, "Search" for the text box. */
  label: string;
  /** "Open, Closed" - option labels, not raw values. */
  text: string;
  /** An "is not" chip: `text` already starts with the "not" word; shown in the error colour. */
  not?: boolean;
}

/** What narrows the list right now, in words: the chips and the no-results message. */
export function activeFilters<R>(definition: ListDefinition<R>, query: ListQuery, labels: { search?: string; not?: string; none?: string } = {}): ActiveFilter[] {
  const { search: searchLabel = "Search", not: notLabel = "not", none: noneLabel = "none" } = labels;
  const active: ActiveFilter[] = [];
  if (query.q !== "") {
    const field = definition.searchIn?.find((candidate) => candidate.key === query.qIn);
    active.push({ key: "q", label: field === undefined ? searchLabel : `${searchLabel} (${field.label})`, text: query.q });
  }
  for (const filter of definition.filters ?? []) {
    const labelOf = (value: string): string =>
      value === NONE_VALUE && filter.none === true ? noneLabel : (filterOptions(filter)?.find((option) => option.value === value)?.label ?? value);
    const values = query.filters[filter.key];
    if (values !== undefined && values.length > 0) {
      active.push({ key: filter.key, label: filter.label, text: filter.kind === "bool" ? "" : values.map(labelOf).join(", ") });
    }
    const not = query.exclude?.[filter.key];
    if (not !== undefined && not.length > 0) {
      active.push({ key: filter.key, label: filter.label, text: `${notLabel} ${not.map(labelOf).join(", ")}`, not: true });
    }
  }
  return active;
}

/** Same filters (not page or sort)? Selecting "all matching" is only valid while this holds. */
export function sameFilters(a: ListQuery, b: ListQuery): boolean {
  return JSON.stringify([a.q, a.qIn ?? "", a.filters, a.exclude ?? {}]) === JSON.stringify([b.q, b.qIn ?? "", b.filters, b.exclude ?? {}]);
}
