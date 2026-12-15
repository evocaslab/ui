/**
 * The pure part of the swipe gestures: a small state machine fed with pointer positions and times, with no DOM and no
 * timers of its own except the long-press callback it is given. `useSwipe` wires it to pointer and wheel events.
 *
 * One press goes idle → pending → dragging (a horizontal drag follows the finger) or ignored (a vertical move is
 * left to the browser's scrolling). A press that never moves is a tap (left or right third = previous or next) or a long
 * press.
 */

export type SwipeDirection = "previous" | "next";

export interface SwipeOptions {
  /** Distance in px past which a release commits; default a quarter of the width, at least 48. */
  threshold?: number | undefined;
  /** Speed in px per ms past which a short flick commits; default 0.5. */
  flickVelocity?: number | undefined;
  /** The shortest flick that counts, in px; default 24. */
  flickDistance?: number | undefined;
  /** Movement in px before a press becomes a drag or a scroll; default 8. */
  slop?: number | undefined;
  /** Share of the drag that follows the finger when there is nothing further; default 0.3. */
  resistance?: number | undefined;
  /** Milliseconds a still press waits before it is a long press; default 500. */
  longPressMs?: number | undefined;
  /** Milliseconds after a wheel step before the next one counts; default 450. */
  wheelCooldownMs?: number | undefined;
}

export interface SwipeHandlers {
  /** The offset in px to draw while dragging (already reduced at the ends). */
  onDrag?: (offset: number) => void;
  /** A release that committed. */
  onCommit?: (direction: SwipeDirection) => void;
  /** A drag that ended without committing: the content springs back. */
  onCancel?: () => void;
  /** A tap in the left or right third. */
  onTap?: (zone: SwipeDirection | "center") => void;
  onLongPress?: () => void;
  /** Whether there is a slide in that direction; used for the end resistance and to refuse a commit. */
  canMove?: (direction: SwipeDirection) => boolean;
}

export interface Point {
  x: number;
  y: number;
  /** Milliseconds, any origin. */
  t: number;
}

type Phase = "idle" | "pending" | "dragging" | "ignored";

export const SWIPE_DEFAULTS = {
  flickVelocity: 0.5,
  flickDistance: 24,
  slop: 8,
  resistance: 0.3,
  longPressMs: 500,
  wheelCooldownMs: 450,
  minThreshold: 48,
  thresholdShare: 0.25,
} as const;

export class SwipeTracker {
  private phase: Phase = "idle";
  private start: Point = { x: 0, y: 0, t: 0 };
  private last: Point = { x: 0, y: 0, t: 0 };
  private longPressed = false;
  private longPressTimer: ReturnType<typeof setTimeout> | undefined;
  private lastWheel = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly handlers: SwipeHandlers,
    private readonly options: SwipeOptions = {},
  ) {}

  get dragging(): boolean {
    return this.phase === "dragging";
  }

  private get slop(): number {
    return this.options.slop ?? SWIPE_DEFAULTS.slop;
  }

  private thresholdFor(width: number): number {
    return this.options.threshold ?? Math.max(SWIPE_DEFAULTS.minThreshold, width * SWIPE_DEFAULTS.thresholdShare);
  }

  /** The offset to draw for a raw horizontal distance: reduced where there is no slide to go to. */
  private offsetFor(dx: number): number {
    const direction: SwipeDirection = dx < 0 ? "next" : "previous";
    const blocked = this.handlers.canMove?.(direction) === false;
    return blocked ? dx * (this.options.resistance ?? SWIPE_DEFAULTS.resistance) : dx;
  }

  down(point: Point): void {
    this.clearTimer();
    this.phase = "pending";
    this.start = point;
    this.last = point;
    this.longPressed = false;
    const delay = this.options.longPressMs ?? SWIPE_DEFAULTS.longPressMs;
    this.longPressTimer = setTimeout(() => {
      if (this.phase === "pending") {
        this.longPressed = true;
        this.handlers.onLongPress?.();
      }
    }, delay);
  }

  move(point: Point): void {
    if (this.phase === "idle" || this.phase === "ignored") return;
    this.last = point;
    const dx = point.x - this.start.x;
    const dy = point.y - this.start.y;
    if (this.phase === "pending") {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < this.slop) return;
      this.clearTimer();
      this.phase = Math.abs(dx) > Math.abs(dy) ? "dragging" : "ignored";
      if (this.phase === "ignored") return;
    }
    this.handlers.onDrag?.(this.offsetFor(dx));
  }

  /** The press ended. `width` is the element's width (for the threshold and the tap zones), `left` its left edge. */
  up(point: Point, width: number, left = 0): void {
    this.clearTimer();
    const phase = this.phase;
    this.phase = "idle";
    if (phase === "dragging") {
      this.finishDrag(point, width);
    } else if (phase === "pending" && !this.longPressed) {
      const share = width > 0 ? (point.x - left) / width : 0.5;
      this.handlers.onTap?.(share < 1 / 3 ? "previous" : share > 2 / 3 ? "next" : "center");
    }
  }

  /** The browser took the press (a scroll started, or the pointer was lost): nothing commits. */
  cancel(): void {
    this.clearTimer();
    const wasDragging = this.phase === "dragging";
    this.phase = "idle";
    if (wasDragging) this.handlers.onCancel?.();
  }

  /** A wheel step. Only a mostly sideways one counts, once per cooldown. Returns true when it moved. */
  wheel(deltaX: number, deltaY: number, now: number, width: number): boolean {
    if (Math.abs(deltaX) <= Math.abs(deltaY)) return false;
    if (Math.abs(deltaX) < Math.min(this.thresholdFor(width), 30)) return false;
    if (now - this.lastWheel < (this.options.wheelCooldownMs ?? SWIPE_DEFAULTS.wheelCooldownMs)) return false;
    const direction: SwipeDirection = deltaX > 0 ? "next" : "previous";
    if (this.handlers.canMove?.(direction) === false) return false;
    this.lastWheel = now;
    this.handlers.onCommit?.(direction);
    return true;
  }

  private finishDrag(point: Point, width: number): void {
    const dx = point.x - this.start.x;
    const elapsed = Math.max(1, point.t - this.start.t);
    const velocity = Math.abs(dx) / elapsed;
    const far = Math.abs(dx) >= this.thresholdFor(width);
    const fast =
      velocity >= (this.options.flickVelocity ?? SWIPE_DEFAULTS.flickVelocity) &&
      Math.abs(dx) >= (this.options.flickDistance ?? SWIPE_DEFAULTS.flickDistance);
    const direction: SwipeDirection = dx < 0 ? "next" : "previous";
    if ((far || fast) && this.handlers.canMove?.(direction) !== false) {
      this.handlers.onCommit?.(direction);
    } else {
      this.handlers.onCancel?.();
    }
  }

  private clearTimer(): void {
    if (this.longPressTimer !== undefined) clearTimeout(this.longPressTimer);
    this.longPressTimer = undefined;
  }
}
