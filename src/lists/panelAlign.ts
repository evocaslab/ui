import { nextTick, ref, type Ref } from "vue";

/** The right edge up to which an element is seen: the window's, or that of the nearest box around it that clips. */
function visibleRight(element: Element): number {
  for (let box = element.parentElement; box !== null && box !== document.body; box = box.parentElement) {
    if (!["", "visible"].includes(getComputedStyle(box).overflowX)) return Math.min(window.innerWidth, box.getBoundingClientRect().right);
  }
  return window.innerWidth;
}

/** Escape in an open disclosure closes it and focuses its button. Put it on the `<details>` as `@keydown.esc`. */
export function closeOnEscape(event: KeyboardEvent): void {
  const details = event.currentTarget;
  if (!(details instanceof HTMLDetailsElement) || !details.open || event.defaultPrevented) return;
  event.preventDefault(); // handled: a menu or a list around it keeps its own Escape for the next press
  details.open = false;
  details.querySelector<HTMLElement>(":scope > summary")?.focus();
}

/**
 * A floating panel (`<details>` with its panel as the only `<div>` child) opens from its button's start edge; when that
 * would leave the window or a box that clips it, it opens from the end edge. Call `onToggle` on the disclosure's
 * `toggle` event and put `data-align="end"` on it while `alignEnd` is true.
 */
export function usePanelAlign(root: Readonly<Ref<HTMLElement | null>>): { alignEnd: Ref<boolean>; onToggle: () => Promise<void> } {
  const alignEnd = ref(false);
  async function onToggle(): Promise<void> {
    alignEnd.value = false;
    if (root.value?.hasAttribute("open") !== true) return;
    await nextTick();
    const panel = root.value.querySelector(":scope > div");
    alignEnd.value = panel !== null && panel.getBoundingClientRect().right > visibleRight(root.value);
  }
  return { alignEnd, onToggle };
}
