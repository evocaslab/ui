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

/** What the query says at one moment, for one key. */
interface Reading<T, K> {
  readonly key: K;
  readonly data: T | undefined;
  readonly error: unknown;
  readonly failed: boolean;
  readonly pending: boolean;
  readonly fetching: boolean;
  readonly placeholder: boolean;
  readonly seed: T | undefined;
}

function readQuery<T, K>(query: SectionQuery<T>, key: MaybeRefOrGetter<K>, seed: MaybeRefOrGetter<T | undefined>): Reading<T, K> {
  const error = toValue(query.error);
  return {
    key: toValue(key),
    data: toValue(query.data),
    error,
    failed: hasQueryError(error, toValue(query.isError)),
    pending: toValue(query.isPending) === true,
    fetching: toValue(query.isFetching) === true,
    placeholder: toValue(query.isPlaceholderData) === true,
    seed: toValue(seed),
  };
}

/** Says whether a reading's data is for its key: by `keyOf`, else by what was last on screen for a key. */
function keyOwnership<T, K>(keyOf: ((data: T) => K) | undefined): (reading: Reading<T, K>) => boolean {
  let shown: { readonly key: K; readonly data: T } | undefined;

  const owns = ({ key, data, pending, fetching, failed, placeholder }: Reading<T, K>): boolean => {
    if (data === undefined || placeholder) return false;
    if (keyOf !== undefined) return Object.is(keyOf(data), key);
    const carriedOver = shown !== undefined && !Object.is(key, shown.key) && Object.is(data, shown.data);
    // Another key's data stays another key's while the new request runs, and after it fails.
    return !(carriedOver && (fetching || pending || failed));
  };

  return (reading) => {
    const owned = owns(reading);
    const { key, data, pending } = reading;
    if (owned && data !== undefined && !pending) shown = { key, data };
    return owned;
  };
}

/** The state and the data that go with it. */
function classify<T, K>(reading: Reading<T, K>, owned: boolean): { state: SectionLoadState; data: T | undefined; previousData: T | undefined } {
  if (owned) return { state: "fresh", data: reading.data, previousData: undefined };
  const previousData = reading.data;
  if (reading.failed) return { state: "failed", data: undefined, previousData };
  if (reading.seed !== undefined) return { state: "seed", data: reading.seed, previousData };
  return { state: previousData === undefined ? "pending" : "previous", data: undefined, previousData };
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
  const owns = keyOwnership<T, K>(options.keyOf);
  const snapshot = computed(() => {
    const reading = readQuery(query, key, options.seed);
    const view = classify(reading, owns(reading));
    const fresh = view.state === "fresh";
    return {
      ...view,
      key: reading.key,
      isRefreshing: fresh && reading.fetching && !reading.failed,
      refreshFailed: fresh && reading.failed,
      error: reading.failed ? reading.error : undefined,
    };
  });
  const pick = <V>(read: (value: typeof snapshot.value) => V) => computed(() => read(snapshot.value));

  return {
    state: pick((s) => s.state),
    data: pick((s) => s.data),
    previousData: pick((s) => s.previousData),
    isFresh: pick((s) => s.state === "fresh"),
    isSeed: pick((s) => s.state === "seed"),
    isPrevious: pick((s) => s.state === "previous"),
    isPending: pick((s) => s.state === "pending"),
    isFailed: pick((s) => s.state === "failed"),
    isRefreshing: pick((s) => s.isRefreshing),
    refreshFailed: pick((s) => s.refreshFailed),
    error: pick((s) => s.error),
    key: pick((s) => s.key),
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
