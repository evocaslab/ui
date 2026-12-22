/** Copies `text` to the clipboard; resolves `false` (never throws) when the browser refuses. Falls back to a hidden textarea where the async API is missing (plain http), and gives focus back to the element that had it. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.clipboard?.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the textarea.
  }
  try {
    return copyWithTextarea(text);
  } catch {
    return false;
  }
}

function copyWithTextarea(text: string): boolean {
  const focused = document.activeElement;
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.setAttribute("aria-hidden", "true");
  area.style.cssText = "position:fixed;top:0;left:0;opacity:0";
  // Inside a modal <dialog> everything outside it is inert, so the textarea goes into the open dialog.
  (focused?.closest("dialog") ?? document.body).append(area);
  try {
    area.select();
    return typeof document.execCommand === "function" && document.execCommand("copy");
  } finally {
    area.remove();
    // Selecting the textarea took the focus; without this it ends on <body> and a keyboard user starts over.
    if (focused instanceof HTMLElement || focused instanceof SVGElement) focused.focus({ preventScroll: true });
  }
}
