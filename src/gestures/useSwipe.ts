import { onBeforeUnmount, ref, watch, type Ref } from "vue";

import { SwipeTracker, type Point, type SwipeHandlers, type SwipeOptions } from "./swipeTracker";

/** Controls a press on these keeps its own meaning: a tap on a link or a button is never a "next" tap. */
const INTERACTIVE = "a[href], button, input, select, textarea, summary, [role='button'], [contenteditable='true']";

export interface UseSwipeOptions extends SwipeOptions {
  /** Elements (a selector) whose presses are ignored; default links, buttons and form controls. */
  ignore?: string | undefined;
}

export interface Swipe {
  /** The drawn offset in px while a finger or the mouse drags; 0 at rest. */
  offset: Ref<number>;
  dragging: Ref<boolean>;
  /** True when the user asks for reduced motion: draw no spring-back or slide animation. */
  reducedMotion: Ref<boolean>;
}

const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;

const point = (event: PointerEvent): Point => ({ x: event.clientX, y: event.clientY, t: event.timeStamp });

/** Feeds one element's pointer and wheel events to a tracker; returns the function that removes them again. */
function listen(element: HTMLElement, tracker: SwipeTracker, ignore: string): () => void {
  let pointerId: number | undefined;
  const ignored = (event: Event): boolean => event.target instanceof Element && event.target.closest(ignore) !== null;

  const onDown = (event: PointerEvent): void => {
    if (pointerId !== undefined || (event.pointerType === "mouse" && event.button !== 0) || ignored(event)) return;
    pointerId = event.pointerId;
    tracker.down(point(event));
  };
  const onMove = (event: PointerEvent): void => {
    if (event.pointerId !== pointerId) return;
    const wasDragging = tracker.dragging;
    tracker.move(point(event));
    if (!wasDragging && tracker.dragging) {
      try {
        element.setPointerCapture(event.pointerId);
      } catch {
        // A pointer that is already gone cannot be captured; the drag still works inside the element.
      }
    }
  };
  const onUp = (event: PointerEvent): void => {
    if (event.pointerId !== pointerId) return;
    pointerId = undefined;
    const rect = element.getBoundingClientRect();
    tracker.up(point(event), rect.width, rect.left);
  };
  const onCancel = (event: PointerEvent): void => {
    if (event.pointerId !== pointerId) return;
    pointerId = undefined;
    tracker.cancel();
  };
  const onWheel = (event: WheelEvent): void => {
    const step = { x: event.deltaX, y: event.deltaY, t: event.timeStamp };
    if (tracker.wheel(step, element.getBoundingClientRect().width)) event.preventDefault();
  };

  element.addEventListener("pointerdown", onDown);
  element.addEventListener("pointermove", onMove);
  element.addEventListener("pointerup", onUp);
  element.addEventListener("pointercancel", onCancel);
  element.addEventListener("wheel", onWheel, { passive: false });
  return () => {
    element.removeEventListener("pointerdown", onDown);
    element.removeEventListener("pointermove", onMove);
    element.removeEventListener("pointerup", onUp);
    element.removeEventListener("pointercancel", onCancel);
    element.removeEventListener("wheel", onWheel);
  };
}

/**
 * Horizontal swipe gestures on one element, on pointer events (touch, pen and mouse): a drag that follows the pointer
 * with resistance where there is nothing further, a far or fast flick that commits, a tap in the left or right third, a
 * long press, and a sideways wheel. A mostly vertical move is left to the browser, so give the element
 * `touch-action: pan-y`. Handlers are the same as `SwipeTracker`'s; the drag offset is also returned as a ref.
 */
export function useSwipe(
  target: Ref<HTMLElement | null>,
  handlers: SwipeHandlers,
  options: UseSwipeOptions = {},
): Swipe {
  const offset = ref(0);
  const dragging = ref(false);
  const reducedMotion = ref(prefersReducedMotion());
  const rest = (): void => {
    dragging.value = false;
    offset.value = 0;
  };

  const tracker = new SwipeTracker(
    {
      ...handlers,
      onDrag: (value) => {
        dragging.value = true;
        offset.value = value;
        handlers.onDrag?.(value);
      },
      onCommit: (direction) => {
        rest();
        handlers.onCommit?.(direction);
      },
      onCancel: () => {
        rest();
        handlers.onCancel?.();
      },
    },
    options,
  );

  let detach: (() => void) | undefined;
  // `sync`: the listeners exist as soon as the element does, not a tick later.
  watch(
    target,
    (element) => {
      detach?.();
      detach = element ? listen(element, tracker, options.ignore ?? INTERACTIVE) : undefined;
    },
    { immediate: true, flush: "sync" },
  );
  onBeforeUnmount(() => {
    tracker.cancel();
    detach?.();
  });

  return { offset, dragging, reducedMotion };
}
