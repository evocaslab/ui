/** The request state of a list widget (`useListWidget`): whose rows the source holds, and the widget's refresh of them. */
import { computed, nextTick, onScopeDispose, ref, shallowRef, watch, type ComputedRef, type Ref } from "vue";

import type { ListRowsSource } from "./listSource";

/** How long a changed query waits for a source that neither loads nor changes before its rows count as the answer. */
const SAME_ANSWER_MS = 1000;

/**
 * The app's rows and request state. After the query changes the source may still hold the older rows, so the widget
 * shows its placeholder until the source answers: a load that started after the change ends, or `rows`, `total` or
 * `error` become different ones (a cache hit). A cache that answers with the very same rows gives no sign; they count
 * after one second in which nothing loads. So a source that waits longer before it asks (a long debounce) sets
 * `loading` at once, and a source drops the late answer to an older query. Without `loading` the rows are the app's own
 * and always belong to the query.
 */
export interface ListWidgetSource<R> extends ListRowsSource<R> {
  /**
   * When the rows were loaded, from a data layer that knows (a cache may hand over older rows); null while unknown.
   * Absent: the widget notes the time of each load it sees end, and shows none for rows from a cache.
   */
  updatedAt?: Ref<Date | number | null>;
}

type Source = ListWidgetSource<unknown>;
const isLoading = (source: Source): boolean => source.loading?.value === true;
const errorOf = (source: Source): unknown => source.error?.value ?? null;

/** The same rows in a new array (a computed that cuts or copies them) are no new answer. */
function sameRows(now: readonly unknown[], before: readonly unknown[]): boolean {
  return now.length === before.length && now.every((row, at) => row === before[at]);
}

/** Calls back when the source holds other rows, another total or a new error. */
function onNews(source: Source, then: (hasNewRows: boolean) => void): void {
  watch([source.rows, () => source.total?.value, () => errorOf(source)], ([rows, total, error], [oldRows, oldTotal, oldError]) => {
    const hasNewRows = !sameRows(rows, oldRows);
    if (hasNewRows || total !== oldTotal || (error !== null && error !== oldError)) then(hasNewRows);
  });
}

/** Calls back when a load starts (at once) and when it has ended (after the source has set its rows too). */
function onLoads(source: Source, started: () => void, ended: () => void): void {
  const run = (then: () => void, on: boolean) => (now: boolean): void => {
    if (now === on) then();
  };
  watch(() => isLoading(source), run(started, true), { flush: "sync" });
  watch(() => isLoading(source), run(ended, false));
}

/** One timer that starts again on each call and ends with the component. */
function useDelay(then: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  onScopeDispose(() => {
    clearTimeout(timer);
  }, true);
  return () => {
    clearTimeout(timer);
    timer = setTimeout(then, SAME_ANSWER_MS);
  };
}

interface Answers {
  /** The rows on screen are the answer to the query. */
  current: ComputedRef<boolean>;
  /** The query changed and nothing has answered it yet, not even a failure. */
  waiting: Ref<boolean>;
  /** Take what the source holds as the answer to the query, unless it is loading or failed. */
  accept: () => boolean;
}

/** The rule in the doc comment of `ListWidgetSource`; `onAnswer` gets the time of the rows, null when it is unknown. */
function useAnswers(source: Source, key: ComputedRef<string>, onAnswer: (at: Date | null) => void): Answers {
  const answered = ref<string | null>(key.value);
  const waiting = ref(false);
  // The query a running load was started for, and whether the source gave anything new since the query changed.
  let asked = key.value;
  let isNew = false;

  function accept(): boolean {
    if (isLoading(source)) return false;
    waiting.value = false;
    if (errorOf(source) !== null) return false;
    answered.value = key.value;
    return true;
  }
  const acceptLater = useDelay(() => {
    if (waiting.value) accept();
  });

  function onQuery(): void {
    isNew = false;
    waiting.value = answered.value !== key.value;
    acceptLater();
  }
  function onLoadEnd(): void {
    // The end of a load from before the change, with nothing new: it was cancelled, the answer is still to come.
    if (waiting.value && asked !== key.value && !isNew) {
      acceptLater();
    } else if (accept()) onAnswer(new Date());
  }

  if (source.loading !== undefined) watch(key, onQuery, { flush: "sync" });
  const onLoadStart = (): void => {
    asked = key.value;
  };
  onLoads(source, onLoadStart, onLoadEnd);
  onNews(source, (hasNewRows) => {
    if (!waiting.value && answered.value === key.value) return;
    isNew = true;
    if (!isLoading(source)) {
      if (accept()) onAnswer(null);
    } else if (hasNewRows) {
      // Cached rows that the data layer loads again; an emptied array is only its cleared screen, nobody's answer.
      answered.value = source.rows.value.length > 0 ? key.value : null;
      onAnswer(null);
    }
  });
  return { current: computed(() => source.loading === undefined || answered.value === key.value), waiting, accept };
}

interface Refreshing {
  refetch: (() => unknown) | undefined;
  key: ComputedRef<string>;
  onDone: (isPromise: boolean) => void;
  onFailed: (failure: unknown) => void;
}

/** One refresh at a time; one from before a change of the query says nothing about the new one, so it is forgotten. */
function useRefresh({ refetch, key, onDone, onFailed }: Refreshing): { running: ComputedRef<boolean>; refresh: () => Promise<void> } {
  const running = shallowRef<symbol | null>(null);
  watch(
    key,
    () => {
      running.value = null;
    },
    { flush: "sync" },
  );
  async function refresh(): Promise<void> {
    if (running.value !== null || refetch === undefined) return;
    const own = Symbol("refresh");
    running.value = own;
    try {
      const result = refetch();
      await result;
      await nextTick();
      if (running.value === own) onDone(result instanceof Promise);
    } catch (failure) {
      if (running.value === own) onFailed(failure);
    } finally {
      if (running.value === own) running.value = null;
    }
  }
  return { running: computed(() => running.value !== null), refresh };
}

export interface WidgetLoads {
  /** The rows on screen are the answer to the query. */
  current: ComputedRef<boolean>;
  busy: ComputedRef<boolean>;
  error: ComputedRef<unknown>;
  updatedAt: ComputedRef<Date | null>;
  refresh: () => Promise<void>;
}

/** The source's request state and the widget's refresh as one; `key` names the query. */
export function useWidgetLoads(source: Source, key: ComputedRef<string>, refetch: (() => unknown) | undefined): WidgetLoads {
  const loadedAt = shallowRef<Date | null>(null);
  const refreshError = shallowRef<unknown>(null);
  function onAnswer(at: Date | null): void {
    refreshError.value = null;
    loadedAt.value = at;
  }
  const { current, waiting, accept } = useAnswers(source, key, onAnswer);
  watch(
    key,
    () => {
      refreshError.value = null;
    },
    { flush: "sync" },
  );
  const { running, refresh } = useRefresh({
    refetch,
    key,
    onDone: (isPromise) => {
      // Without a promise only the source's own `loading` tells when the new rows are there.
      if ((isPromise || source.loading === undefined) && accept()) onAnswer(new Date());
    },
    onFailed: (failure) => {
      waiting.value = false;
      refreshError.value = failure ?? "";
    },
  });

  return {
    current,
    busy: computed(() => running.value || waiting.value || isLoading(source)),
    error: computed(() => source.error?.value ?? refreshError.value),
    updatedAt: computed(() => {
      const at = source.updatedAt === undefined ? loadedAt.value : source.updatedAt.value;
      return typeof at === "number" ? new Date(at) : at;
    }),
    refresh,
  };
}
