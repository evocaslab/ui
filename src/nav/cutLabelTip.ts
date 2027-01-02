import { nextTick, onBeforeUnmount, ref, type ShallowRef } from "vue";

import { placeBubble } from "../shell/placeBubble";

/** Space between the row and the bubble beside it, and to the window's edge. */
const GAP = 6;

const isCut = (label: Element): boolean => label.scrollHeight > label.clientHeight + 1 || label.scrollWidth > label.clientWidth + 1;

/** Beside the row, so it covers no other entry; where the window has no room there, below or above it. */
function place(row: HTMLElement, bubble: HTMLElement): void {
  const box = row.getBoundingClientRect();
  const rtl = getComputedStyle(row).direction === "rtl";
  const left = rtl ? box.left - GAP - bubble.offsetWidth : box.right + GAP;
  if (left < GAP || left + bubble.offsetWidth > document.documentElement.clientWidth - GAP) {
    placeBubble(row, bubble, "bottom");
    return;
  }
  bubble.style.left = `${String(left)}px`;
  bubble.style.top = `${String(Math.max(GAP, box.top + (box.height - bubble.offsetHeight) / 2))}px`;
}

/** Takes the row's `title` away and returns the bubble's text with a function that puts the title back. */
function takeTitle(row: HTMLElement, name: Element): { full: string; restore: () => void } {
  const description = row.getAttribute("title");
  row.removeAttribute("title");
  const full = name.textContent.trim();
  return {
    full: description === null ? full : `${full}: ${description}`,
    restore: () => {
      if (description !== null) row.title = description;
    },
  };
}

/** Escape and the moves of the row, watched only while the bubble is open. */
function watchWindow(onDismiss: () => void, onMove: () => void): () => void {
  // Capture phase on the window: the first Escape closes the bubble only, not a drawer or a dialog around the menu.
  const onEscape = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    onDismiss();
  };
  window.addEventListener("keydown", onEscape, true);
  window.addEventListener("scroll", onMove, true);
  window.addEventListener("resize", onMove);
  return () => {
    window.removeEventListener("keydown", onEscape, true);
    window.removeEventListener("scroll", onMove, true);
    window.removeEventListener("resize", onMove);
  };
}

/**
 * The tooltip of a menu label that is cut: on hover and on focus, closed by Escape, by leaving and by blur, and the
 * pointer may move onto it (WCAG 1.4.13). The bubble repeats the row's own text, which assistive technology already
 * reads in full, so it is hidden from it. `rows` selects the elements holding a `label`; `enabled` turns it off.
 */
export function useCutLabelTip(bubble: Readonly<ShallowRef<HTMLElement | null>>, { rows, label }: { rows: string; label: string }, enabled: () => boolean) {
  const text = ref<string | null>(null);
  let row: HTMLElement | null = null;
  // The row's own `title` (its description) is set aside while the bubble is open, so two tooltips never overlap.
  let close: (() => void)[] = [];

  const reposition = (): void => {
    if (row !== null && bubble.value !== null) place(row, bubble.value);
  };
  function hide(): void {
    for (const undo of close) undo();
    close = [];
    row = null;
    text.value = null;
  }

  /** For `mouseover` and `focusin` on the menu. */
  function show(event: Event): void {
    if (!(event.target instanceof Element) || bubble.value?.contains(event.target) === true) return;
    const found = event.target.closest<HTMLElement>(rows);
    if (found === row) return;
    hide();
    const name = found?.querySelector(label);
    if (found === null || name === null || name === undefined || !enabled() || !isCut(name)) return;
    row = found;
    const { full, restore } = takeTitle(found, name);
    text.value = full;
    close = [restore, watchWindow(hide, reposition)];
    // After the DOM update, so the bubble has its size; without the Popover API it stays a fixed-position bubble.
    void nextTick(() => {
      bubble.value?.showPopover?.();
      reposition();
    });
  }

  /** For `mouseout` and `focusout`: moving within the row or onto the bubble keeps it open. */
  function leave(event: MouseEvent | FocusEvent): void {
    const to = event.relatedTarget;
    if (to instanceof Node && (row?.contains(to) === true || bubble.value?.contains(to) === true)) return;
    hide();
  }

  onBeforeUnmount(hide);
  return { text, show, leave };
}
