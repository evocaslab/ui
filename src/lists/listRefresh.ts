import { computed, getCurrentScope, isRef, onScopeDispose, ref, watch, type ComputedRef, type Ref } from "vue";

export interface ListRefreshOptions {
  /** Load the rows again (the app's refetch); a returned promise is awaited. */
  refresh: () => unknown;
  /** Seconds between automatic refreshes; 0 or absent is off. A ref may change it later. */
  every?: number | Ref<number>;
  /** The source's own request state: a refresh it runs with rows on screen also counts as "refreshing". */
  loading?: Ref<boolean>;
  /** True while rows are on screen. */
  hasRows: () => boolean;
  /** Failed refreshes in a row after which automatic refreshing pauses; default 3. */
  maxFailures?: number;
}

export interface ListRefresh {
  /** Refresh now; resolves when the app's refresh settles. Never throws: a failure marks the rows stale. */
  refresh: () => Promise<void>;
  /** True while a refresh runs with rows on screen (the page keeps showing them). */
  refreshing: ComputedRef<boolean>;
  /** True when the rows may be out of date: a tick was skipped (row edited, tab hidden) or a refresh failed. */
  stale: Ref<boolean>;
  /** True after `maxFailures` failed refreshes in a row: the timer no longer refreshes; a refresh that works resumes it. */
  paused: Ref<boolean>;
  /** Set it while a row is being edited: automatic refreshes wait, so an edit is never overwritten. */
  editing: Ref<boolean>;
  /** When the last refresh through `refresh` finished well; null before the first one. */
  updatedAt: Ref<Date | null>;
}

const hidden = (): boolean => typeof document !== "undefined" && document.visibilityState === "hidden";

/** The interval, the end-of-edit and the tab-shown triggers; all removed when the effect scope ends. */
function schedule(own: { every: Ref<number>; editing: Ref<boolean>; tick: () => void; catchUp: () => void }): void {
  let timer: ReturnType<typeof setInterval> | undefined;
  const stop = (): void => {
    clearInterval(timer);
    timer = undefined;
  };
  watch(
    own.every,
    (seconds) => {
      stop();
      if (seconds > 0) timer = setInterval(own.tick, seconds * 1000);
    },
    { immediate: true },
  );
  watch(
    own.editing,
    (now) => {
      if (!now) own.catchUp();
    },
    { flush: "sync" },
  );
  const onVisible = (): void => {
    if (!hidden()) own.catchUp();
  };
  if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVisible);
  if (getCurrentScope() !== undefined) {
    onScopeDispose(() => {
      stop();
      if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisible);
    });
  }
}

/**
 * Refresh for a list: on demand, and every `every` seconds when set. A tick is skipped while a row is edited, the tab
 * is hidden or a refresh still runs; a skipped tick marks the rows stale, and they refresh once the edit ends or the
 * tab is shown again. The timer and the listener go with the component (effect scope).
 */
export function useListRefresh(options: ListRefreshOptions): ListRefresh {
  const running = ref(false);
  const stale = ref(false);
  const editing = ref(false);
  const paused = ref(false);
  let failures = 0;
  const updatedAt = ref<Date | null>(null);
  const every = isRef(options.every) ? options.every : ref(options.every ?? 0);

  async function refresh(): Promise<void> {
    if (running.value) return;
    running.value = true;
    try {
      await options.refresh();
      stale.value = false;
      failures = 0;
      paused.value = false;
      updatedAt.value = new Date();
    } catch {
      stale.value = true;
      failures += 1;
      if (failures >= (options.maxFailures ?? 3)) paused.value = true;
    } finally {
      running.value = false;
    }
  }

  const blocked = (): boolean => editing.value || hidden();
  function tick(): void {
    if (running.value || paused.value || options.loading?.value === true) return;
    if (blocked()) stale.value = true;
    else void refresh();
  }
  /** A skipped tick is made up once nothing blocks it any more. */
  function catchUp(): void {
    if (stale.value && !paused.value && every.value > 0 && !blocked()) void refresh();
  }

  schedule({ every, editing, tick, catchUp });

  return {
    refresh,
    refreshing: computed(() => (running.value || options.loading?.value === true) && options.hasRows()),
    stale,
    paused,
    editing,
    updatedAt,
  };
}
