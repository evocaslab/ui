const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/**
 * Call just before removing `box` (a banner, a toast, a snack): when keyboard focus is inside it, move focus to the next
 * focusable element after it in the document (else the one before it), so it does not fall to the page body and the
 * next Tab starts from the top. Does nothing when focus is elsewhere. Returns the element that got the focus, if any.
 */
export function keepFocusAfterRemoval(box: Element | null): HTMLElement | null {
  const active = document.activeElement;
  if (box === null || active === null || active === document.body || !box.contains(active)) return null;
  const candidates = [...document.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => !box.contains(el) && el.closest("[hidden], [inert]") === null,
  );
  const after = candidates.find((el) => (box.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0);
  const before = [...candidates].reverse().find((el) => (box.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING) !== 0);
  const target = after ?? before ?? null;
  target?.focus();
  return target;
}
