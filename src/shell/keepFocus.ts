import { nextTick, watch } from "vue";
import type { WatchSource } from "vue";

const FOCUSABLE = "a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]";

/** Nobody holds the focus: it fell to the page, or to an element that was removed or switched off. */
function focusIsLost(): boolean {
  const active = document.activeElement;
  return active === null || active === document.body || active.matches(":disabled");
}

/** Focus `element`; one that cannot take focus by itself (a box, a heading) can for this once. */
function focusOnce(element: HTMLElement): void {
  if (!element.matches(FOCUSABLE)) {
    element.tabIndex = -1;
    element.addEventListener("blur", () => element.removeAttribute("tabindex"), { once: true });
  }
  element.focus();
}

/**
 * A button that is disabled while its work runs loses the focus (the browser drops it to the page). This gives it back
 * when `busy` ends, unless the user has moved on or the button is gone.
 */
export function useFocusAfterBusy(button: () => HTMLElement | null | undefined, busy: () => boolean): void {
  let held = false;
  // Before the DOM update: the button still has the focus when the work starts.
  watch(busy, async (now) => {
    if (now) {
      held = button()?.contains(document.activeElement) === true;
      return;
    }
    if (!held) return;
    held = false;
    await nextTick();
    if (focusIsLost()) button()?.focus();
  });
}

/**
 * When a change of `source` removes or disables the focused control inside `box`, the element that `target` returns
 * after the update gets the focus. `box` is read before the update.
 */
export function useFocusAfterChange(source: WatchSource<unknown>, box: () => Element | null | undefined, target: () => HTMLElement | null | undefined): void {
  watch(source, async () => {
    const active = document.activeElement;
    if (active === null || box()?.contains(active) !== true) return;
    await nextTick();
    if (active.isConnected && !active.matches(":disabled")) return;
    if (focusIsLost()) target()?.focus();
  });
}

/**
 * For a box that is swapped for another one (an error for a spinner, a spinner for the content): when the focus was
 * inside the box, what stands in its place gets it, so Tab goes on from there and a screen reader reads the result.
 */
export function useFocusAfterSwap(source: WatchSource<unknown>, box: () => Element | null | undefined): void {
  watch(source, async () => {
    const old = box();
    if (old?.contains(document.activeElement) !== true) return;
    const parent = old.parentElement;
    const before = old.previousElementSibling;
    await nextTick();
    if (old.isConnected || !focusIsLost()) return;
    const next = before === null ? parent?.firstElementChild : before.nextElementSibling;
    if (next instanceof HTMLElement) focusOnce(next);
    else parent?.closest<HTMLElement>("[tabindex]")?.focus();
  });
}
