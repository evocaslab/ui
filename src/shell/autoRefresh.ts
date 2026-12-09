import { getCurrentScope, onScopeDispose, ref, watch, type Ref } from "vue";

import { readJson, writeJson, type KeyValueStorage } from "../lists/storage";

/** The intervals offered, in seconds; 0 is off. */
export const AUTO_REFRESH_OPTIONS = [0, 60, 600, 3600] as const;
export type AutoRefreshSeconds = (typeof AUTO_REFRESH_OPTIONS)[number];

export function isAutoRefreshSeconds(value: unknown): value is AutoRefreshSeconds {
  return AUTO_REFRESH_OPTIONS.some((option) => option === value);
}

export interface AutoRefresh {
  seconds: Ref<AutoRefreshSeconds>;
  choose: (value: AutoRefreshSeconds) => void;
}

export interface AutoRefreshOptions {
  /** Refresh once when a hidden tab becomes visible again (only while an interval is chosen and nothing is busy). */
  refreshOnVisible?: boolean;
  /** The whole storage key, instead of `ui.refresh.<key>.v1`, for an app that already stores the choice under its own key. */
  storageKey?: string;
  /** A tick (and the visible refresh) is skipped while this returns true. */
  busy?: () => boolean;
  /** Where the choice is kept; defaults to the browser's `localStorage`. */
  storage?: KeyValueStorage;
}

/**
 * Calls `refresh` every chosen interval and remembers the choice per screen (`ui.refresh.<key>.v1`, or
 * `options.storageKey`). A tick is skipped while the tab is hidden or `busy` is true, so a slow request is never stacked
 * on itself. With `options.refreshOnVisible` a tab that becomes visible again refreshes once at once. Off by default.
 */
export function useAutoRefresh(key: string, refresh: () => void, options: AutoRefreshOptions = {}): AutoRefresh {
  const { busy, storage } = options;
  const storageKey = options.storageKey ?? `ui.refresh.${key}.v1`;
  const stored = readJson(storageKey, storage);
  const seconds = ref<AutoRefreshSeconds>(isAutoRefreshSeconds(stored) ? stored : 0);
  let timer: ReturnType<typeof setInterval> | undefined;
  const stop = (): void => {
    clearInterval(timer);
    timer = undefined;
  };
  watch(
    seconds,
    (value) => {
      stop();
      if (value === 0) return;
      timer = setInterval(() => {
        if (document.visibilityState === "hidden" || busy?.() === true) return;
        refresh();
      }, value * 1000);
    },
    { immediate: true, flush: "sync" },
  );
  const onVisible = (): void => {
    if (document.visibilityState === "visible" && seconds.value !== 0 && busy?.() !== true) refresh();
  };
  if (options.refreshOnVisible === true) document.addEventListener("visibilitychange", onVisible);
  if (getCurrentScope() !== undefined) {
    onScopeDispose(() => {
      stop();
      document.removeEventListener("visibilitychange", onVisible);
    });
  }
  return {
    seconds,
    choose: (value) => {
      seconds.value = value;
      writeJson(storageKey, value, storage);
    },
  };
}
