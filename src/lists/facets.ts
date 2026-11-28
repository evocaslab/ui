import { filterValues, inSearch, matches, matchesQuery } from "./clientQuery";
import { filterOptions } from "./filterOptions";
import { NONE_VALUE, type ListDefinition, type ListQuery, type QuickFilter } from "./listDefinition";

/** Filter key -> option value -> number of rows. */
export type FacetCounts = Record<string, Record<string, number>>;

/**
 * Counts for the options of every `facet` filter over client-side rows: how many rows each option would show given
 * the search and all OTHER active filters. A filter's own selection (is and is not) is left out of its own counts,
 * so choosing "Open" does not zero the other statuses. A filter with `none` also counts its "none" option. For a
 * paged list the server counts instead (`ListSource.facets`). A date-range filter is not applied here.
 */
export function facetCounts<R>(rows: readonly R[], definition: ListDefinition<R>, query: ListQuery): FacetCounts {
  const filters = definition.filters ?? [];
  const result: FacetCounts = {};
  for (const facet of filters.filter((filter) => filter.facet === true)) {
    const keys = [...(filterOptions(facet) ?? []).map((option) => option.value), ...(facet.none === true ? [NONE_VALUE] : [])];
    const counts: Record<string, number> = Object.fromEntries(keys.map((key) => [key, 0]));
    for (const row of rows) {
      if (!inSearch(definition, row, query) || !filters.every((other) => other.key === facet.key || matches(definition, row, { filter: other, query }))) continue;
      for (const value of new Set(filterValues(definition, row, facet))) {
        if (value in counts) counts[value] = (counts[value] ?? 0) + 1;
      }
    }
    result[facet.key] = counts;
  }
  return result;
}

/** `query` with the quick filter's values set on top of it (its keys replace the query's own for those filters). */
export function withQuickFilter(query: ListQuery, quick: QuickFilter): ListQuery {
  const filters = { ...query.filters };
  const exclude = { ...query.exclude };
  for (const [key, values] of Object.entries(quick.filters ?? {})) {
    filters[key] = [...values];
    Reflect.deleteProperty(exclude, key);
  }
  for (const [key, values] of Object.entries(quick.exclude ?? {})) {
    exclude[key] = [...values];
    Reflect.deleteProperty(filters, key);
  }
  return { ...query, filters, exclude: Object.keys(exclude).length > 0 ? exclude : undefined };
}

/** Quick filter key -> rows it would show on top of the search and the other active filters (client-side rows). */
export function quickFilterCounts<R>(rows: readonly R[], definition: ListDefinition<R>, query: ListQuery): Record<string, number> {
  const result: Record<string, number> = {};
  for (const quick of definition.quickFilters ?? []) {
    const applied = withQuickFilter(query, quick);
    result[quick.key] = rows.filter((row) => matchesQuery(definition, row, applied)).length;
  }
  return result;
}
