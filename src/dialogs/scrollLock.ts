import { getCurrentScope, onScopeDispose, readonly, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from "vue";

export interface ScrollLock {
  /** This holder holds the lock now. */
  locked: Readonly<Ref<boolean>>;
  /** Take the lock (a second call from the same holder does nothing). */
  lock: () => void;
  /** Give it back; the page scrolls again when the last holder lets go. */
  unlock: () => void;
}

interface Saved {
  overflow: string;
  paddingRight: string;
}

// One counter for the page: two open dialogs each hold the lock, and only the last one to close gives the scroll back.
let holders = 0;
let saved: Saved | undefined;

function apply(): void {
  const root = document.documentElement;
  const body = document.body;
  saved = { overflow: root.style.overflow, paddingRight: body.style.paddingRight };
  // The scrollbar disappears with the overflow: pad the body by its width so the layout does not jump sideways. A page
  // with `scrollbar-gutter: stable` keeps the gutter itself; jsdom (clientWidth 0) has no scrollbar to measure.
  const gutter = getComputedStyle(root).getPropertyValue("scrollbar-gutter");
  const width = window.innerWidth - root.clientWidth;
  if (root.clientWidth > 0 && width > 0 && !gutter.includes("stable")) {
    const padding = Number.parseFloat(getComputedStyle(body).paddingRight) || 0;
    body.style.paddingRight = `${String(padding + width)}px`;
  }
  root.style.overflow = "hidden";
}

function restore(): void {
  if (saved === undefined) return;
  document.documentElement.style.overflow = saved.overflow;
  document.body.style.paddingRight = saved.paddingRight;
  saved = undefined;
}

/**
 * Locks page scroll while this holder is active: the root gets `overflow: hidden` and the body is padded by the
 * scrollbar's width, and the previous inline styles come back when the last holder lets go. With `active` (a ref or
 * getter) the lock follows it; without, call `lock()` and `unlock()`. The lock goes with the scope. Safe to import on the
 * server: the document is touched only by a lock.
 */
export function useScrollLock(active?: MaybeRefOrGetter<boolean>): ScrollLock {
  const locked = ref(false);

  function lock(): void {
    if (locked.value || typeof document === "undefined") return;
    locked.value = true;
    holders += 1;
    if (holders === 1) apply();
  }

  function unlock(): void {
    if (!locked.value) return;
    locked.value = false;
    holders -= 1;
    if (holders === 0) restore();
  }

  if (active !== undefined) {
    watch(
      () => toValue(active),
      (on) => {
        if (on) lock();
        else unlock();
      },
      { immediate: true, flush: "sync" },
    );
  }
  if (getCurrentScope() !== undefined) onScopeDispose(unlock);
  return { locked: readonly(locked), lock, unlock };
}
