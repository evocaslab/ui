import { readonly, ref, type Ref } from "vue";

export interface BusyOptions {
  /** Work shorter than this (ms) never shows: no flash for a fast request. Default 300. */
  delay?: number;
  /** Once shown, `busy` stays on at least this long (ms), so it does not blink off. Default 500. */
  minHold?: number;
}

export interface Busy {
  /** True while work runs (after the show delay), and for the minimum hold once shown. */
  busy: Readonly<Ref<boolean>>;
  /** How many pieces of work are in flight now, shown or not. */
  pending: Readonly<Ref<number>>;
  /** Count one piece of work in; the returned function counts it out (a second call does nothing). */
  start: () => () => void;
  /** Count one piece of work out (never below zero). Prefer the function `start` returns. */
  stop: () => void;
  /** Count a promise in until it settles; returns the same promise. */
  track: <T>(work: Promise<T>) => Promise<T>;
  /** Count each route navigation (lazy page chunks included) from its start to its end, cancel or failure; a new
   * navigation ends the one it replaces. Returns a function that removes the hooks (and ends a navigation in flight). */
  trackRouter: (router: BusyRouter) => () => void;
}

/** The part of a vue-router `Router` that `trackRouter` uses (typed by shape, so the package needs no router import). */
export interface BusyRouter {
  beforeEach(guard: () => void): () => void;
  afterEach(hook: () => void): () => void;
  onError(handler: () => void): () => void;
}

/** When `busy` turns on and off: `begin` when work is in flight, `end` when none is left. */
function busyTiming(busy: Ref<boolean>, delay: number, minHold: number): { begin: () => void; end: () => void } {
  let shownAt = 0;
  let showTimer: ReturnType<typeof setTimeout> | undefined;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;

  function show(): void {
    showTimer = undefined;
    busy.value = true;
    shownAt = Date.now();
  }

  function hide(): void {
    hideTimer = undefined;
    busy.value = false;
  }

  function begin(): void {
    if (hideTimer !== undefined) {
      clearTimeout(hideTimer);
      hideTimer = undefined;
    }
    if (busy.value || showTimer !== undefined) return;
    if (delay > 0) showTimer = setTimeout(show, delay);
    else show();
  }

  function end(): void {
    if (showTimer !== undefined) {
      clearTimeout(showTimer);
      showTimer = undefined;
      return;
    }
    const left = shownAt + minHold - Date.now();
    if (left > 0) hideTimer = setTimeout(hide, left);
    else hide();
  }

  return { begin, end };
}

/** An in-flight counter of its own (one region, or a test); `useBusy()` is the page-wide one. */
export function createBusy(options: BusyOptions = {}): Busy {
  const busy = ref(false);
  const pending = ref(0);
  const timing = busyTiming(busy, options.delay ?? 300, options.minHold ?? 500);

  function stop(): void {
    if (pending.value === 0) return;
    pending.value -= 1;
    if (pending.value === 0) timing.end();
  }

  function start(): () => void {
    pending.value += 1;
    timing.begin();
    let done = false;
    return () => {
      if (done) return;
      done = true;
      stop();
    };
  }

  function track<T>(work: Promise<T>): Promise<T> {
    const end = start();
    return work.finally(end);
  }

  function trackRouter(router: BusyRouter): () => void {
    let end: (() => void) | undefined;
    const finish = (): void => {
      end?.();
      end = undefined;
    };
    const removers = [
      router.beforeEach(() => {
        finish();
        end = start();
      }),
      router.afterEach(finish),
      router.onError(finish),
    ];
    return () => {
      for (const remove of removers) remove();
      finish();
    };
  }

  return { busy: readonly(busy), pending: readonly(pending), start, stop, track, trackRouter };
}

const shared = createBusy();

/** The page-wide in-flight counter: every caller shares it, so one busy indicator covers all requests. */
export function useBusy(): Busy {
  return shared;
}
