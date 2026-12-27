import { nextTick, onScopeDispose, ref, watch } from "vue";
import type { Ref, WatchSource } from "vue";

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
 * A control that is disabled while work runs loses the focus (the browser drops it to the page). This gives it back to
 * the control of `box` (a button, or a group of them) that had it when `busy` ends, unless the user has moved on: the
 * focus is elsewhere, or a press outside `box` left it on the page. A control that is gone or still disabled then hands
 * it to `fallback`. The page is never scrolled: the user may be reading further down.
 */
export function useFocusAfterBusy(box: () => HTMLElement | null | undefined, busy: () => boolean, fallback?: () => HTMLElement | null | undefined): void {
  let held: HTMLElement | null = null;
  const pressed = (event: Event): void => {
    if (event.target instanceof Node && box()?.contains(event.target) !== true) held = null;
  };
  const stopListening = (): void => {
    document.removeEventListener("pointerdown", pressed, true);
  };
  onScopeDispose(() => {
    if (typeof document !== "undefined") stopListening();
  });
  // Before the DOM update: the control still has the focus when the work starts.
  watch(busy, async (now) => {
    const active = document.activeElement;
    if (now) {
      held = active instanceof HTMLElement && box()?.contains(active) === true ? active : null;
      if (held !== null) document.addEventListener("pointerdown", pressed, true);
      return;
    }
    stopListening();
    const control = held;
    held = null;
    if (control === null) return;
    await nextTick();
    if (!focusIsLost()) return;
    control.focus({ preventScroll: true });
    if (focusIsLost()) fallback?.()?.focus({ preventScroll: true });
  });
}

/**
 * A button that has the focus when its work starts must keep it: a disabled one drops it, and a screen reader then hears
 * nothing of the work. True while such a button is held: leave it enabled, mark it `aria-disabled` and stop its presses
 * with `holdPress`. A button without the focus is disabled as usual. The focus comes back too when the app disables it.
 */
export function useFocusWhileBusy(button: () => HTMLElement | null | undefined, busy: () => boolean): Ref<boolean> {
  const held = ref(false);
  useFocusAfterBusy(button, busy);
  // Before the DOM update, as above.
  watch(busy, (now) => {
    held.value = now && document.activeElement !== null && document.activeElement === button();
  });
  return held;
}

/** For `@click.capture`: the app's listeners do not run and a submit button does not send its form. */
export function holdPress(event: Event): void {
  event.preventDefault();
  event.stopImmediatePropagation();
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
 * For a list whose rows have their own buttons (Remove, Cancel, Dismiss): when a change of `source` takes the focused
 * button away, the last button of the row now in that place gets the focus, or `fallback` when no row is left.
 */
export function useFocusAfterRemoval(source: WatchSource<unknown>, list: () => Element | null | undefined, fallback: () => HTMLElement | null | undefined): void {
  watch(source, async () => {
    const active = document.activeElement;
    const at = [...(list()?.children ?? [])].findIndex((row) => row.contains(active));
    if (at < 0) return;
    await nextTick();
    if (!focusIsLost()) return;
    const rows = [...(list()?.children ?? [])];
    const buttons = rows[Math.min(at, rows.length - 1)]?.querySelectorAll<HTMLElement>("button:not(:disabled)") ?? [];
    ([...buttons].at(-1) ?? fallback())?.focus();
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
