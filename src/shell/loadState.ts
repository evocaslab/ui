import { computed, readonly, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from "vue";

/** The five honest loading states of a section. */
export type SectionLoadState = "fresh" | "seed" | "previous" | "pending" | "failed";

/**
 * The shape of a query result that `useSectionLoad` reads (typed by shape, so the kit imports no query library).
 * Fields may be plain values, refs, or getters.
 */
export interface SectionQuery<T> {
  readonly data: MaybeRefOrGetter<T | undefined>;
  readonly error?: MaybeRefOrGetter<unknown>;
  readonly isPending?: MaybeRefOrGetter<boolean>;
  readonly isFetching?: MaybeRefOrGetter<boolean>;
  readonly isPlaceholderData?: MaybeRefOrGetter<boolean>;
  readonly isError?: MaybeRefOrGetter<boolean>;
}

/** Options for `useSectionLoad`. */
export interface SectionLoadOptions<T, K = unknown> {
  /** Partial or seed data for the current key, shown while the full answer loads. */
  seed?: MaybeRefOrGetter<T | undefined>;
  /** Reads the key that `data` belongs to, when the payload carries it (e.g. `(item) => item.id`). */
  keyOf?: (data: T) => K;
}

/** Derived state of one independently loaded section of a page. */
export interface SectionLoad<T> {
  /** Which of the five states this section is in for the current key. */
  readonly state: Readonly<Ref<SectionLoadState>>;
  /** Data belonging to the current key (`fresh` or `seed`). Strictly `undefined` while `previous`, `pending`, or `failed`. */
  readonly data: Readonly<Ref<T | undefined>>;
  /** Old data from a previous key (or placeholder data), read on purpose and marked inert/busy. */
  readonly previousData: Readonly<Ref<T | undefined>>;
  /** True when the current state is `fresh`. */
  readonly isFresh: Readonly<Ref<boolean>>;
  /** True when showing `seed` (partial) data for the current key. */
  readonly isSeed: Readonly<Ref<boolean>>;
  /** True when the only data available belongs to a previous key. */
  readonly isPrevious: Readonly<Ref<boolean>>;
  /** True when there is no data yet for the current key and loading is in progress. */
  readonly isPending: Readonly<Ref<boolean>>;
  /** True when the request failed with no fresh data for the current key. */
  readonly isFailed: Readonly<Ref<boolean>>;
  /** True when a refresh is running while fresh data is already on screen. */
  readonly isRefreshing: Readonly<Ref<boolean>>;
  /** True when a refresh failed while good data for the current key is still on screen. */
  readonly refreshFailed: Readonly<Ref<boolean>>;
  /** The query's error, when present. */
  readonly error: Readonly<Ref<unknown>>;
  /** The key this section is currently loading. */
  readonly key: Readonly<Ref<unknown>>;
}

function hasQueryError(error: unknown, isError: boolean | undefined): boolean {
  if (isError === true) return true;
  return error !== undefined && error !== null && error !== false && error !== "";
}

/**
 * Tells one section of a page whether its data is `fresh`, `seed` (partial), `previous` (from the prior key),
 * `pending` (loading with no data), or `failed`. `data` is strictly `undefined` while `previous`; old rows are read
 * on purpose through `previousData`.
 */
export function useSectionLoad<T, K = unknown>(
  query: SectionQuery<T>,
  key: MaybeRefOrGetter<K>,
  options: SectionLoadOptions<T, K> = {},
): SectionLoad<T> {
  let lastSettledKey: K | undefined;
  let lastData: T | undefined;
  let hasSettled = false;

  const snapshot = computed(() => {
    const currentKey = toValue(key);
    const rawData = toValue(query.data);
    const rawError = toValue(query.error);
    const failed = hasQueryError(rawError, toValue(query.isError));
    const pending = toValue(query.isPending) === true;
    const fetching = toValue(query.isFetching) === true;
    const placeholder = toValue(query.isPlaceholderData) === true;
    const seedValue = toValue(options.seed);

    let belongsToCurrent = false;
    if (rawData !== undefined && !placeholder) {
      if (options.keyOf !== undefined) {
        belongsToCurrent = Object.is(options.keyOf(rawData), currentKey);
      } else if (hasSettled && !Object.is(currentKey, lastSettledKey) && (fetching || pending) && Object.is(rawData, lastData)) {
        belongsToCurrent = false;
      } else {
        belongsToCurrent = true;
      }
    }

    if (belongsToCurrent && !pending && !fetching && !failed) {
      lastSettledKey = currentKey;
      lastData = rawData;
      hasSettled = true;
    }

    const staleData = !belongsToCurrent && rawData !== undefined ? rawData : undefined;

    let state: SectionLoadState;
    let data: T | undefined;
    let previousData: T | undefined;

    if (rawData !== undefined && belongsToCurrent) {
      state = "fresh";
      data = rawData;
      previousData = undefined;
    } else if (failed) {
      state = "failed";
      data = undefined;
      previousData = staleData;
    } else if (seedValue !== undefined) {
      state = "seed";
      data = seedValue;
      previousData = staleData;
    } else if (staleData !== undefined) {
      state = "previous";
      data = undefined;
      previousData = staleData;
    } else {
      state = "pending";
      data = undefined;
      previousData = undefined;
    }

    return {
      key: currentKey,
      state,
      data,
      previousData,
      isRefreshing: state === "fresh" && fetching && !failed,
      refreshFailed: state === "fresh" && failed,
      error: failed ? rawError : undefined,
    };
  });

  const state = computed(() => snapshot.value.state);
  const data = computed(() => snapshot.value.data);
  const previousData = computed(() => snapshot.value.previousData);
  const isFresh = computed(() => snapshot.value.state === "fresh");
  const isSeed = computed(() => snapshot.value.state === "seed");
  const isPrevious = computed(() => snapshot.value.state === "previous");
  const isPending = computed(() => snapshot.value.state === "pending");
  const isFailed = computed(() => snapshot.value.state === "failed");
  const isRefreshing = computed(() => snapshot.value.isRefreshing);
  const refreshFailed = computed(() => snapshot.value.refreshFailed);
  const error = computed(() => snapshot.value.error);
  const currentKey = computed(() => snapshot.value.key);

  return {
    state,
    data,
    previousData,
    isFresh,
    isSeed,
    isPrevious,
    isPending,
    isFailed,
    isRefreshing,
    refreshFailed,
    error,
    key: currentKey,
  };
}

/** Options for `usePageLoad`. */
export interface PageLoadOptions {
  /** Spoken once when a switch starts loading across the page's sections. */
  loadingText?: string;
  /** Spoken once when all sections settle without error. */
  readyText?: string;
  /** Spoken once when a switch settles with one or more failed sections. */
  failedText?: string;
}

/** Combined state across all sections of a page: one announcement per switch and one gate for write controls. */
export interface PageLoad {
  /** True only when every section holds `fresh` data for the current key. Use to gate write controls. */
  readonly canWrite: Readonly<Ref<boolean>>;
  /** True while any section is `pending` or `previous`. */
  readonly isSwitching: Readonly<Ref<boolean>>;
  /** True when every section is `fresh`. */
  readonly isReady: Readonly<Ref<boolean>>;
  /** True when any section is `failed` or has `refreshFailed`. */
  readonly hasError: Readonly<Ref<boolean>>;
  /** True when any section is showing `previous` data. */
  readonly hasPrevious: Readonly<Ref<boolean>>;
  /** Worst/most-urgent state across all sections (`failed > previous > pending > seed > fresh`). */
  readonly state: Readonly<Ref<SectionLoadState>>;
  /** One polite announcement per switch (not one per section). */
  readonly announcement: Readonly<Ref<string>>;
}

/**
 * Coordinates several `useSectionLoad` results on one page: emits one announcement per switch (regardless of how many
 * sections flip) and exposes `canWrite` so write controls stay disabled while any section is not `fresh`.
 */
export function usePageLoad(
  sections: readonly SectionLoad<unknown>[] | Readonly<Record<string, SectionLoad<unknown>>>,
  options: PageLoadOptions = {},
): PageLoad {
  const loadingText = options.loadingText ?? "Loading…";
  const readyText = options.readyText ?? "Loaded.";
  const failedText = options.failedText ?? "Some sections could not be loaded.";

  const list = computed(() => (Array.isArray(sections) ? sections : Object.values(sections)));
  const hasPrevious = computed(() => list.value.some((section) => section.state.value === "previous"));
  const isSwitching = computed(() => list.value.some((section) => section.state.value === "pending" || section.state.value === "previous"));
  const isReady = computed(() => list.value.length > 0 && list.value.every((section) => section.state.value === "fresh"));
  const hasError = computed(() => list.value.some((section) => section.state.value === "failed" || section.refreshFailed.value));
  const canWrite = computed(() => list.value.every((section) => section.state.value === "fresh"));

  const state = computed<SectionLoadState>(() => {
    const states = list.value.map((section) => section.state.value);
    if (states.includes("failed")) return "failed";
    if (states.includes("previous")) return "previous";
    if (states.includes("pending")) return "pending";
    if (states.includes("seed")) return "seed";
    return "fresh";
  });

  const announcement = ref(isSwitching.value ? loadingText : "");
  let wasSwitching = isSwitching.value;

  watch(isSwitching, (now) => {
    if (now && !wasSwitching) {
      announcement.value = loadingText;
    } else if (!now && wasSwitching) {
      announcement.value = hasError.value ? failedText : readyText;
    }
    wasSwitching = now;
  });

  return {
    canWrite,
    isSwitching,
    isReady,
    hasError,
    hasPrevious,
    state,
    announcement: readonly(announcement),
  };
}
