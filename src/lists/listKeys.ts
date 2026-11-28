export type ListKeyAction = "next" | "previous" | "open" | "toggle" | "search" | "clear" | "selectPage" | "help";

/** Elements where typing must never be taken for a shortcut. */
function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/** Ctrl+A, or Cmd+A on macOS: no other modifier. */
function isSelectAll(event: KeyboardEvent): boolean {
  return (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "a";
}

/**
 * Which list shortcut a key press is, or null: `j`/`k` move, Enter opens, `x` selects, `/` searches, Ctrl/Cmd+A
 * selects the page, Escape clears, `?` shows the shortcut list.
 * Ignored while typing in a field, with another modifier, or when the row's own button or link has focus for Enter.
 */
export function listKeyAction(event: KeyboardEvent): ListKeyAction | null {
  if (isEditable(event.target)) return null;
  if (isSelectAll(event)) return "selectPage";
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  switch (event.key) {
    case "j":
    case "ArrowDown":
      return "next";
    case "k":
    case "ArrowUp":
      return "previous";
    case "x":
      return "toggle";
    case "/":
      return "search";
    case "?":
      return "help";
    case "Escape":
      return "clear";
    case "Enter": {
      const tag = event.target instanceof HTMLElement ? event.target.tagName : "";
      return tag === "BUTTON" || tag === "A" ? null : "open";
    }
    default:
      return null;
  }
}
