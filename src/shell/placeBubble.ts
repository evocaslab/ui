/** Space between the trigger and its bubble, and between the bubble and the window edge. */
const GAP = 6;
const EDGE = 8;

export type BubbleSide = "top" | "bottom";

/**
 * Put a fixed-position bubble below (or above) its trigger, on the side asked for unless it would leave the window and
 * the other side has room, and kept inside the window horizontally. Returns the side used.
 */
export function placeBubble(trigger: Element, bubble: HTMLElement, wanted: BubbleSide): BubbleSide {
  const rect = trigger.getBoundingClientRect();
  const width = bubble.offsetWidth;
  const height = bubble.offsetHeight;
  const below = rect.bottom + GAP;
  const above = rect.top - GAP - height;
  let side = wanted;
  if (side === "bottom" && below + height > window.innerHeight && above >= 0) side = "top";
  else if (side === "top" && above < 0) side = "bottom";
  bubble.style.left = `${String(Math.max(EDGE, Math.min(rect.left, window.innerWidth - width - EDGE)))}px`;
  bubble.style.top = `${String(side === "top" ? above : below)}px`;
  return side;
}
