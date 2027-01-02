import { nextTick, ref, watch } from "vue";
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
 * A control that is disabled while work runs loses the focus (the browser drops it to the page). When `busy` ends, the
 * control of `box` that had it gets it back without a scroll, or `fallback` when that is gone or still disabled.
 * Not when the user has moved on: the focus is elsewhere, or a press was outside `box`.
 */
export function useFocusAfterBusy(box: () => HTMLElement | null | undefined, busy: () => boolean, fallback?: () => HTMLElement | null | undefined): void {
  let held: HTMLElement | null = null;
  const press = (event: Event): void => {
    if (!event.composedPath().some((at) => at === box())) held = null;
  };
  // Before the DOM update: the control still has the focus when the work starts.
  watch(busy, async (now, _, onCleanup) => {
    const active = document.activeElement;
    if (now) {
      held = active instanceof HTMLElement && box()?.contains(active) === true ? active : null;
      document.addEventListener("pointerdown", press, true);
      onCleanup(() => { document.removeEventListener("pointerdown", press, true); });
      return;
    }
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
 * Attributes of a button that cannot act now (its work runs, or there is nothing left to do): `v-bind="held(off)"`.
 * It keeps the focus (a `disabled` button drops it to the page), reads as disabled and ignores presses.
 */
export function held(off: boolean): { "aria-disabled"?: "true"; onClickCapture?: (event: Event) => void } {
  return off ? { "aria-disabled": "true", onClickCapture: holdPress } : {};
}

/** What can take the focus instead of `control`: the focusable elements after it, then those before it, nearest first. */
function neighbours(control: Element): HTMLElement[] {
  const all = [...document.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (element) => element !== control && element.tabIndex >= 0 && element.closest("[hidden], [inert]") === null,
  );
  const after = all.filter((element) => (control.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0);
  const before = all.filter((element) => !after.includes(element)).reverse();
  return [...after, ...before];
}

/**
 * For a control that removes itself (a chip's ✕, "Done", "Load more"): when a change of `source` takes the focused
 * control of `box` away, the nearest one that is still there gets the focus. `box` is read before the update.
 */
export function useFocusWhenRemoved(source: WatchSource<unknown>, box: () => Element | null | undefined): void {
  watch(source, async () => {
    const active = document.activeElement;
    if (active === null || box()?.contains(active) !== true) return;
    const near = neighbours(active);
    await nextTick();
    // The component's own handler, which runs first, may have placed it already.
    if (!focusIsLost()) return;
    for (const element of near) {
      if (!element.isConnected) continue;
      element.focus();
      if (!focusIsLost()) return;
    }
  });
}

/**
 * For a box whose controls are switched off while `busy` (an `inert` cover, a disabled fieldset): the focus waits on
 * `parking`, which stays usable, and goes back to its control afterwards.
 */
export function useFocusParkedWhileBusy(box: () => HTMLElement | null | undefined, parking: () => HTMLElement | null | undefined, busy: () => boolean): void {
  let from: HTMLElement | null = null;
  watch(busy, async (now) => {
    const active = document.activeElement;
    if (now) {
      const place = parking();
      from = active instanceof HTMLElement && box()?.contains(active) === true ? active : null;
      if (from !== null && place !== null && place !== undefined) focusOnce(place);
      return;
    }
    const control = from;
    from = null;
    if (control === null) return;
    await nextTick();
    // The user has moved on when something else than the parking place holds the focus.
    if (focusIsLost() || document.activeElement === parking()) control.focus({ preventScroll: true });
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
