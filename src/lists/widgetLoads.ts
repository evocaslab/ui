/** The request state of a list widget (`useListWidget`): whose rows the source holds, and the widget's refresh of them. */
import { computed, nextTick, ref, shallowRef, watch, type ComputedRef, type Ref } from "vue";

import type { ListRowsSource } from "./listSource";

/** The app's rows and request state for a widget. */
export interface ListWidgetSource<R> extends ListRowsSource<R> {
  /**
   * True while the rows still belong to the query before (TanStack Query: `isPlaceholderData`); the widget shows its
   * placeholder then. Give it whenever the data layer knows. Without it, and with `loading`, the rows count again after
   * a change of the query once a load has ended or `rows` or `total` changed: a source that cancels a load, or whose
   * cache may answer with the very same rows, needs `isPrevious`. With neither, the rows always belong to the query.
   */
  isPrevious?: Ref<boolean>;
  /**
   * When the rows were loaded, from a data layer that knows (a cache may hand over older rows); null while unknown.
   * Absent: the widget notes the time of each load it sees end, and shows none for rows from a cache.
   */
  updatedAt?: Ref<Date | number | null>;
}

export interface WidgetLoads {
  /** The rows on screen are the answer to the query. */
  current: ComputedRef<boolean>;
  busy: ComputedRef<boolean>;
  error: ComputedRef<unknown>;
  updatedAt: ComputedRef<Date | null>;
  refresh: () => Promise<void>;
}

/** One refresh at a time; one from before a change of the query is forgotten: it says nothing about the new one. */
function useRefresh(key: ComputedRef<string>, refetch: (() => unknown) | undefined, on: { done: (isPromise: boolean) => void; failed: (failure: unknown) => void }) {
  const own = shallowRef<symbol | null>(null);
  const forget = (): void => {
    own.value = null;
  };
  watch(key, forget, { flush: "sync" });
  async function refresh(): Promise<void> {
    if (own.value !== null || refetch === undefined) return;
    const mine = Symbol("refresh");
    own.value = mine;
    try {
      const result = refetch();
      await result;
      await nextTick();
      if (own.value === mine) on.done(result instanceof Promise);
    } catch (failure) {
      if (own.value === mine) on.failed(failure);
    } finally {
      if (own.value === mine) forget();
    }
  }
  return { running: computed(() => own.value !== null), refresh };
}

const asDate = (at: Date | number | null): Date | null => (typeof at === "number" ? new Date(at) : at);

/** The source's request state and the widget's refresh as one; `key` names the query. */
export function useWidgetLoads(source: ListWidgetSource<unknown>, key: ComputedRef<string>, refetch: (() => unknown) | undefined): WidgetLoads {
  // The query the rows are for, and the one that was last answered, with rows or a failure.
  const rowsFor = ref(key.value);
  const answered = ref(key.value);
  const loadedAt = shallowRef<Date | null>(null);
  const refreshError = shallowRef<unknown>(null);
  const loading = computed(() => source.loading?.value === true);
  const sourceError = computed(() => source.error?.value ?? null);

  function loaded(): void {
    answered.value = key.value;
    if (sourceError.value !== null) return;
    rowsFor.value = key.value;
    loadedAt.value = new Date();
    refreshError.value = null;
  }
  watch(loading, (now) => {
    if (!now) loaded();
  });
  watch([source.rows, () => source.total?.value], () => {
    rowsFor.value = answered.value = key.value;
  });
  watch(sourceError, (now) => {
    if (now !== null) answered.value = key.value;
  });
  // The time and the failure of the query before say nothing about the new one.
  const forget = (): void => {
    loadedAt.value = refreshError.value = null;
  };
  watch(key, forget, { flush: "sync" });
  const { running, refresh } = useRefresh(key, refetch, {
    // Without a promise only the source's own `loading` tells when the new rows are there.
    done: (isPromise) => {
      if (!loading.value && (isPromise || source.loading === undefined)) loaded();
    },
    failed: (failure) => {
      answered.value = key.value;
      refreshError.value = failure ?? "";
    },
  });

  const current = computed(() => (source.isPrevious === undefined ? source.loading === undefined || rowsFor.value === key.value : !source.isPrevious.value));
  return {
    current,
    busy: computed(() => running.value || loading.value || (!current.value && answered.value !== key.value)),
    error: computed(() => sourceError.value ?? refreshError.value),
    updatedAt: computed(() => asDate(source.updatedAt === undefined ? loadedAt.value : source.updatedAt.value)),
    refresh,
  };
}
