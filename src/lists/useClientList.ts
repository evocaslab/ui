import { ref, shallowRef, toValue, watchEffect, type MaybeRefOrGetter, type Ref } from "vue";

import { matchingRows } from "./clientQuery";
import { facetCounts, quickFilterCounts, type FacetCounts } from "./facets";
import type { ListDefinition } from "./listDefinition";
import { useList, type List, type UseListOptions } from "./useList";

/** The request state of the app's own fetch, passed through to the list (`list.status`): the skeleton and the error with Retry. */
export interface ClientListState {
  loading?: Ref<boolean>;
  error?: Ref<unknown>;
}

/**
 * `useList` over rows the page already holds (a few thousand at most): the search, filters, sort and page of
 * `list.query` are applied here (`applyListQuery`), the facet and quick filter counts too, and Export gets every
 * matching row. `loading` and `error` (refs) show the loading and error states; pair `error` with the page's `retry`. The rows may change (a ref or getter); the list follows. For a server-side list use `useList`.
 */
export function useClientList<R>(definition: ListDefinition<R>, rows: MaybeRefOrGetter<readonly R[]>, options: UseListOptions<R> & ClientListState = {}): List<R> {
  const { loading, error, ...listOptions } = options;
  const shown = shallowRef<readonly R[]>([]);
  const total = ref(0);
  const facets = ref<FacetCounts>({});
  const quickCounts = ref<Record<string, number>>({});
  const fetchAll = (query: List<R>["query"]): Promise<readonly R[]> => Promise.resolve(matchingRows(toValue(rows), definition, query));
  const list = useList(definition, { rows: shown, total, facets, quickCounts, fetchAll, ...(loading === undefined ? {} : { loading }), ...(error === undefined ? {} : { error }) }, listOptions);
  watchEffect(() => {
    const all = toValue(rows);
    const matching = matchingRows(all, definition, list.query);
    // `list.range`, not the query's page: it follows the remembered page size and the "Load more" mode.
    const { offset, limit } = list.range.value;
    shown.value = matching.slice(offset, offset + limit);
    total.value = matching.length;
    facets.value = facetCounts(all, definition, list.query);
    quickCounts.value = quickFilterCounts(all, definition, list.query);
  });
  return list;
}
