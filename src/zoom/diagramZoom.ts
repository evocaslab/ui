// Zoom and pan for a picture (usually an SVG) in a scrolling box, without a library. The content is `scale` times as
// wide as the box and the box scrolls, so the browser's own scrolling, focus and printing keep working.
//   mouse:    the buttons of UiZoomBox, Ctrl + wheel (about the pointer), drag to pan, double click (zoom in / reset)
//   touch:    two-finger pinch (one finger scrolls natively)
//   keyboard: + and - zoom, 0 resets, arrow keys pan while zoomed and the box has the focus
import { computed, nextTick, onBeforeUnmount, onMounted, readonly, ref, type ComputedRef, type DeepReadonly, type Ref } from "vue";

export const DIAGRAM_ZOOM_MIN = 1;
export const DIAGRAM_ZOOM_MAX = 8;
export const DIAGRAM_ZOOM_STEP = 1.25;
const PAN_STEP_PX = 60;
const DRAG_THRESHOLD_PX = 4;
const EPSILON = 0.001;
/** The zoom a double click jumps to (clamped to the range). */
const DOUBLE_CLICK_ZOOM = 2;

/** `value` inside [min, max]; a non-finite value is `min`. */
export function clampZoom(value: number, min: number = DIAGRAM_ZOOM_MIN, max: number = DIAGRAM_ZOOM_MAX): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * The scroll offset (one axis) that keeps the content point under `point` (px from the box's start edge) where it was
 * when the content grows from `from` to `to` times its base size. Never negative; a non-positive `from` gives 0.
 */
export function zoomScroll(move: { scroll: number; point: number; from: number; to: number }): number {
  const { scroll, point, from, to } = move;
  if (!(from > 0) || !Number.isFinite(to)) return 0;
  return Math.max(0, ((scroll + point) * to) / from - point);
}

/** The zoom factor of one wheel event: lines (`deltaMode` 1) move faster than pixels; scrolling up zooms in. */
export function wheelZoomFactor(deltaY: number, deltaMode: number): number {
  return Math.exp(-deltaY * (deltaMode === 1 ? 0.05 : 0.0025));
}

export interface DiagramZoomOptions {
  /** Smallest zoom (default 1: the content fills the box width). */
  min?: number;
  /** Largest zoom (default 8). */
  max?: number;
  /** Factor of one zoom in or out step (default 1.25). */
  step?: number;
  /** Pixels one arrow key pans (default 60). */
  panStep?: number;
}

export interface DiagramZoomHandlers {
  onWheel: (event: WheelEvent) => void;
  onDblclick: (event: MouseEvent) => void;
  onKeydown: (event: KeyboardEvent) => void;
  onPointerdown: (event: PointerEvent) => void;
  onPointermove: (event: PointerEvent) => void;
  onPointerup: (event: PointerEvent) => void;
  onClickCapture: (event: MouseEvent) => void;
}

export interface DiagramZoom {
  scale: DeepReadonly<Ref<number>>;
  /** True while a mouse drag pans the box. */
  dragging: DeepReadonly<Ref<boolean>>;
  zoomed: ComputedRef<boolean>;
  canZoomIn: ComputedRef<boolean>;
  canZoomOut: ComputedRef<boolean>;
  /** Zoom to `next`, keeping the point at (x, y) in box px (the box centre by default) in place. */
  zoomTo: (next: number, x?: number, y?: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  reset: () => void;
  panBy: (dx: number, dy: number) => void;
  /** Bind them on the scrolling box (`onKeydown` may sit on a parent that also holds the buttons). */
  handlers: DiagramZoomHandlers;
}

interface Point {
  x: number;
  y: number;
}

/** What the handlers share: the box, the scale and the actions on it. */
interface Zoomer {
  box: Ref<HTMLElement | null>;
  scale: Ref<number>;
  zoomed: ComputedRef<boolean>;
  zoomTo: (next: number, x?: number, y?: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  reset: () => void;
  panBy: (dx: number, dy: number) => void;
  /** An event's client point in box px. */
  local: (event: { clientX: number; clientY: number }) => Point;
}

function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])') !== null;
}

const ARROWS: Readonly<Record<string, Point>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

/** Scroll `element` once the content has its new size (the next render). */
function scrollAfterRender(element: HTMLElement, left: number, top: number): void {
  void nextTick(() => {
    element.scrollLeft = left;
    element.scrollTop = top;
  });
}

function createZoomer(box: Ref<HTMLElement | null>, options: Required<DiagramZoomOptions>): Zoomer {
  const { min, max, step } = options;
  const scale = ref(min);
  const zoomed = computed(() => scale.value > min + EPSILON);

  function zoomTo(next: number, x?: number, y?: number): void {
    const from = scale.value;
    const to = clampZoom(next, min, max);
    if (Math.abs(to - from) < EPSILON) return;
    scale.value = to;
    const element = box.value;
    if (element === null) return;
    const left = zoomScroll({ scroll: element.scrollLeft, point: x ?? element.clientWidth / 2, from, to });
    const top = zoomScroll({ scroll: element.scrollTop, point: y ?? element.clientHeight / 2, from, to });
    scrollAfterRender(element, left, top);
  }

  function reset(): void {
    scale.value = min;
    if (box.value !== null) scrollAfterRender(box.value, 0, 0);
  }

  function panBy(dx: number, dy: number): void {
    if (box.value === null) return;
    box.value.scrollLeft += dx;
    box.value.scrollTop += dy;
  }

  function local(event: { clientX: number; clientY: number }): Point {
    const rect = box.value?.getBoundingClientRect();
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
  }

  const zoomIn = (): void => {
    zoomTo(scale.value * step);
  };
  const zoomOut = (): void => {
    zoomTo(scale.value / step);
  };
  return { box, scale, zoomed, zoomTo, zoomIn, zoomOut, reset, panBy, local };
}

function keyHandler(zoomer: Zoomer, panStep: number): (event: KeyboardEvent) => void {
  return (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented || typing(event.target)) return;
    const { key } = event;
    if (key === "+" || key === "=") zoomer.zoomIn();
    else if (key === "-" || key === "_") zoomer.zoomOut();
    else if (key === "0") zoomer.reset();
    else {
      const arrow = ARROWS[key];
      // Arrows pan only on the box itself: on a button or a link inside they keep their own meaning.
      if (arrow === undefined || event.target !== zoomer.box.value || !zoomer.zoomed.value) return;
      zoomer.panBy(arrow.x * panStep, arrow.y * panStep);
    }
    event.preventDefault();
  };
}

/** Two touch pointers: the zoom follows the change of their distance, about their middle. */
function pinchTracker(zoomer: Zoomer) {
  const pointers = new Map<number, Point>();
  let start = 0;
  const distance = (): number => {
    const [a, b] = [...pointers.values()];
    return pointers.size === 2 && a !== undefined && b !== undefined ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  return {
    down(event: PointerEvent): void {
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (distance() > 0) start = distance();
    },
    /** True when the move was a pinch (the caller then stops). */
    move(event: PointerEvent): boolean {
      if (!pointers.has(event.pointerId)) return false;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const now = distance();
      const [a, b] = [...pointers.values()];
      if (start === 0 || now === 0 || a === undefined || b === undefined) return false;
      const middle = zoomer.local({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
      zoomer.zoomTo((zoomer.scale.value * now) / start, middle.x, middle.y);
      start = now;
      event.preventDefault();
      return true;
    },
    up(event: PointerEvent): void {
      pointers.delete(event.pointerId);
      if (distance() === 0) start = 0;
    },
  };
}

/** A mouse drag pans a zoomed box; a drag that moved swallows the click that follows it. */
function dragTracker(zoomer: Zoomer, dragging: Ref<boolean>) {
  let drag: { x: number; y: number; left: number; top: number; id: number } | null = null;
  let moved = false;
  return {
    down(event: PointerEvent): void {
      // A click comes after its own pointerdown: what an earlier drag without a click left behind must not swallow it.
      moved = false;
      const element = zoomer.box.value;
      if (event.pointerType === "touch" || event.button !== 0 || !zoomer.zoomed.value || element === null) return;
      drag = { x: event.clientX, y: event.clientY, left: element.scrollLeft, top: element.scrollTop, id: event.pointerId };
    },
    move(event: PointerEvent): void {
      const element = zoomer.box.value;
      if (drag?.id !== event.pointerId || element === null) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!moved && Math.abs(dx) + Math.abs(dy) > DRAG_THRESHOLD_PX) {
        moved = true;
        dragging.value = true;
        try {
          element.setPointerCapture(event.pointerId);
        } catch {
          // The pointer is already gone (or the browser has no capture): the drag just ends on pointerup.
        }
      }
      if (moved) {
        element.scrollLeft = drag.left - dx;
        element.scrollTop = drag.top - dy;
      }
    },
    up(event: PointerEvent): void {
      if (drag?.id !== event.pointerId) return;
      drag = null;
      dragging.value = false;
    },
    clickCapture(event: MouseEvent): void {
      if (!moved) return;
      event.stopPropagation();
      event.preventDefault();
      moved = false;
    },
  };
}

function pointerHandlers(zoomer: Zoomer, dragging: Ref<boolean>): Omit<DiagramZoomHandlers, "onKeydown"> {
  const pinch = pinchTracker(zoomer);
  const drag = dragTracker(zoomer, dragging);
  return {
    onWheel(event) {
      if (!event.ctrlKey) return; // a plain wheel scrolls the page
      event.preventDefault();
      const point = zoomer.local(event);
      zoomer.zoomTo(zoomer.scale.value * wheelZoomFactor(event.deltaY, event.deltaMode), point.x, point.y);
    },
    onDblclick(event) {
      if (zoomer.zoomed.value) {
        zoomer.reset();
        return;
      }
      const point = zoomer.local(event);
      // With a minimum at or above the usual double-click scale, twice the minimum still zooms in.
      zoomer.zoomTo(Math.max(DOUBLE_CLICK_ZOOM, zoomer.scale.value * DOUBLE_CLICK_ZOOM), point.x, point.y);
    },
    onPointerdown(event) {
      if (event.pointerType === "touch") pinch.down(event);
      drag.down(event);
    },
    onPointermove(event) {
      if (!pinch.move(event)) drag.move(event);
    },
    onPointerup(event) {
      pinch.up(event);
      drag.up(event);
    },
    onClickCapture: drag.clickCapture,
  };
}

/** The printout shows the whole picture: the scale is the minimum while printing and comes back after. */
function usePrintUnzoomed(scale: Ref<number>, min: number): void {
  let saved = min;
  const before = (): void => {
    saved = scale.value;
    scale.value = min;
  };
  const after = (): void => {
    scale.value = saved;
  };
  onMounted(() => {
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
  });
  onBeforeUnmount(() => {
    window.removeEventListener("beforeprint", before);
    window.removeEventListener("afterprint", after);
  });
}

/**
 * Zoom, pan, pinch and keys for the content of `box`. The content must be sized by the scale (UiZoomBox sets the
 * CSS variable `--ui-zoom-scale` and the SVG's width from it). Call it in `setup`: it listens to `beforeprint` and
 * `afterprint` (the printout shows the whole content, unzoomed) until the component unmounts.
 */
export function useDiagramZoom(box: Ref<HTMLElement | null>, options: DiagramZoomOptions = {}): DiagramZoom {
  const min = options.min ?? DIAGRAM_ZOOM_MIN;
  const settings = {
    min,
    max: Math.max(min, options.max ?? DIAGRAM_ZOOM_MAX),
    step: options.step ?? DIAGRAM_ZOOM_STEP,
    panStep: options.panStep ?? PAN_STEP_PX,
  };
  const zoomer = createZoomer(box, settings);
  const dragging = ref(false);
  const canZoomIn = computed(() => zoomer.scale.value < settings.max - EPSILON);
  usePrintUnzoomed(zoomer.scale, min);
  const { zoomed, zoomTo, zoomIn, zoomOut, reset, panBy } = zoomer;
  return {
    scale: readonly(zoomer.scale),
    dragging: readonly(dragging),
    zoomed,
    canZoomIn,
    canZoomOut: zoomed,
    zoomTo,
    zoomIn,
    zoomOut,
    reset,
    panBy,
    handlers: { onKeydown: keyHandler(zoomer, settings.panStep), ...pointerHandlers(zoomer, dragging) },
  };
}
