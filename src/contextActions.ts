import { onBeforeUnmount } from "vue";

import { prefersNativeContextMenu } from "./theme/appearanceState";

/** Where a context menu opens: viewport coordinates (`clientX` / `clientY`). */
export interface ContextPoint {
  x: number;
  y: number;
}

export interface ContextActionsOptions {
  /** How long a touch or pen press must hold to open the menu, in ms (default 500). */
  longPressMs?: number;
  /** How far the pointer may move before the press stops counting as a long press, in px (default 10). */
  moveTolerance?: number;
}

/** The event handlers `useContextActions` returns: bind them on the element that opts in. */
export interface ContextActionsHandlers {
  onContextmenu: (event: MouseEvent) => void;
  onKeydown: (event: KeyboardEvent) => void;
  onPointerdown: (event: PointerEvent) => void;
  onPointermove: (event: PointerEvent) => void;
  onPointerup: (event: PointerEvent) => void;
  onPointercancel: (event: PointerEvent) => void;
  /** Swallows the click that follows a long press (capture phase), so the press does not also activate the element. */
  onClickCapture: (event: MouseEvent) => void;
}

/**
 * The triggers of a context menu on an element that opts in: right mouse button (`contextmenu`), a long press on touch
 * or pen (default 500 ms, cancelled by movement, release or a second finger), and the context-menu key or Shift+F10 on
 * the focused element (the menu then opens at the element's top-left corner area, below it). `open` receives the
 * point and the trigger element. The browser's own menu is suppressed only on the element the handlers are bound to
 * (nothing else on the page changes). A menu is never the only path to an action: also give a visible "more" button
 * or an existing control (`UiContextActions` does). When the person turned the app's context menus off
 * (`customContextMenus`, `UiAppearancePanel`), these triggers do nothing and the browser's own menu opens.
 */
export function useContextActions(
  open: (point: ContextPoint, trigger: HTMLElement) => void,
  options: ContextActionsOptions = {},
): ContextActionsHandlers {
  const press = useLongPress(open, options.longPressMs ?? 500, options.moveTolerance ?? 10);
  return {
    onContextmenu(event) {
      const target = triggerOf(event);
      if (target === null || prefersNativeContextMenu()) return;
      // The long press of a touch screen also raises `contextmenu` on some browsers: one menu, not two.
      event.preventDefault();
      const already = press.fired();
      press.cancel();
      if (already) return;
      open({ x: event.clientX, y: event.clientY }, target);
    },
    onKeydown(event) {
      const target = triggerOf(event);
      if (target === null || event.target !== target || prefersNativeContextMenu()) return;
      if (event.key !== "ContextMenu" && !(event.key === "F10" && event.shiftKey)) return;
      event.preventDefault();
      const box = target.getBoundingClientRect();
      open({ x: box.left + Math.min(24, box.width / 2), y: box.bottom }, target);
    },
    onPointerdown: press.down,
    onPointermove: press.move,
    onPointerup: press.cancel,
    onPointercancel: press.cancel,
    onClickCapture(event) {
      if (!press.consume()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
  };
}

function triggerOf(event: Event): HTMLElement | null {
  return event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
}

/** The long-press state machine: one timer, cancelled by movement, release, cancel or a second pointer. */
function useLongPress(open: (point: ContextPoint, trigger: HTMLElement) => void, holdMs: number, tolerance: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let start: ContextPoint | undefined;
  let pointerId: number | undefined;
  let fired = false;

  function cancel(): void {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    start = undefined;
    pointerId = undefined;
  }
  onBeforeUnmount(cancel);

  return {
    cancel,
    fired: (): boolean => fired,
    /** True once after a long press fired: the click that follows it is to be swallowed. */
    consume(): boolean {
      const was = fired;
      fired = false;
      return was;
    },
    down(event: PointerEvent): void {
      fired = false;
      if (event.pointerType === "mouse" || prefersNativeContextMenu()) return;
      if (timer !== undefined) {
        // A second finger: not a long press.
        cancel();
        return;
      }
      const target = triggerOf(event);
      if (target === null) return;
      start = { x: event.clientX, y: event.clientY };
      pointerId = event.pointerId;
      timer = setTimeout(() => {
        const point = start;
        cancel();
        if (point === undefined) return;
        fired = true;
        open(point, target);
      }, holdMs);
    },
    move(event: PointerEvent): void {
      if (start === undefined || event.pointerId !== pointerId) return;
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > tolerance) cancel();
    },
  };
}
