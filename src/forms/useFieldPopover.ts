/**
 * The floating panel of a field (the date calendar, the multi-choice list). It goes to the top layer (Popover API), so a
 * clipping or scrolling parent never cuts it off; it is placed at the field box, below it or above when the room below is
 * smaller, inside the viewport. Without the API (old browsers, jsdom) it stays the absolutely positioned panel.
 */
import { onBeforeUnmount, watch } from "vue";
import type { Ref } from "vue";

const GAP = 4;
const EDGE = 8;

export interface FieldPopoverOptions {
  /** The element that opens the panel: the panel is placed at its `.ui-field__box`, and a press on it is not "outside". */
  opener: () => HTMLElement | null | undefined;
  /** A press outside the panel and the opener. */
  outside: () => void;
  /** The panel is at least as wide as the box. */
  matchWidth?: boolean;
}

function placeAt(element: HTMLElement, box: Element, matchWidth: boolean): void {
  const rect = box.getBoundingClientRect();
  const viewWidth = document.documentElement.clientWidth;
  const viewHeight = document.documentElement.clientHeight;
  if (matchWidth) element.style.minWidth = `${String(Math.min(rect.width, viewWidth - 2 * EDGE))}px`;
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  const roomBelow = viewHeight - rect.bottom - GAP - EDGE;
  const roomAbove = rect.top - GAP - EDGE;
  const up = roomBelow < height && roomAbove > roomBelow;
  const top = up ? rect.top - GAP - height : rect.bottom + GAP;
  const rtl = getComputedStyle(element).direction === "rtl";
  const left = rtl ? rect.right - width : rect.left;
  element.style.top = `${String(Math.max(EDGE, Math.min(top, viewHeight - height - EDGE)))}px`;
  element.style.left = `${String(Math.max(EDGE, Math.min(left, viewWidth - width - EDGE)))}px`;
}

/** The panel in the top layer: `reveal` shows and places it, `drop` forgets it once it is gone. */
function topLayer(
  panel: Ref<HTMLElement | null>,
  options: FieldPopoverOptions,
  enabled: boolean,
): { place: () => void; reveal: () => void; drop: () => void } {
  let layered = false;
  // The panel's size changes (a month of six week rows): place it again.
  let resized: ResizeObserver | null = null;

  function place(): void {
    const element = panel.value;
    const box = options.opener()?.closest(".ui-field__box");
    if (layered && element !== null && box !== null && box !== undefined) placeAt(element, box, options.matchWidth === true);
  }

  function reveal(): void {
    const element = panel.value;
    if (element === null || !enabled) return;
    try {
      element.showPopover();
      layered = true;
      place();
      if (typeof ResizeObserver === "function") {
        resized ??= new ResizeObserver(place);
        resized.observe(element);
      }
    } catch {
      // Not in the document or already shown elsewhere: keep the absolute placement.
    }
  }

  function drop(): void {
    layered = false;
    resized?.disconnect();
  }

  return { place, reveal, drop };
}

/** `reveal` shows the panel: call it on the tick after `open` turns true, before moving focus into the panel. */
export function useFieldPopover(
  open: Ref<boolean>,
  panel: Ref<HTMLElement | null>,
  options: FieldPopoverOptions,
): { popover: "manual" | undefined; reveal: () => void } {
  // Set the attribute only with the API: a browser (or jsdom) that knows `[popover]` but not `showPopover` hides it.
  const popover = typeof HTMLElement !== "undefined" && typeof HTMLElement.prototype.showPopover === "function" ? "manual" : undefined;
  const { place, reveal, drop } = topLayer(panel, options, popover !== undefined);

  function onPointerdown(event: PointerEvent): void {
    const node = event.target instanceof Node ? event.target : null;
    if (node !== null && (panel.value?.contains(node) === true || options.opener()?.contains(node) === true)) return;
    options.outside();
  }

  function listen(on: boolean): void {
    if (on) {
      document.addEventListener("pointerdown", onPointerdown);
      window.addEventListener("scroll", place, true);
      window.addEventListener("resize", place);
    } else {
      drop();
      document.removeEventListener("pointerdown", onPointerdown);
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    }
  }

  watch(open, listen);
  onBeforeUnmount(() => {
    listen(false);
  });

  return { popover, reveal };
}
