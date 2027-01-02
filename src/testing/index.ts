// Helpers for consumers' tests (`@evocaslab/ui/testing`); never imported by the library itself.

import { localeParityProblems } from "../locale/translate";

export { brandContrastProblems } from "./brandContrast";
export { expectNoStale, gateRequests, staleTextFindings } from "./loadState";
export type { ExpectNoStaleOptions, GatedRequest, RequestGate } from "./loadState";

/**
 * Throw when a locale lacks a key of `defaults`, has a key it does not, or uses other `{placeholders}`; the message
 * lists every problem. In a test: `expectLocaleParity(en, { uk, ru })`.
 */
export function expectLocaleParity(defaults: Readonly<Record<string, string>>, locales: Readonly<Record<string, Readonly<Record<string, string>>>>): void {
  const problems = localeParityProblems(defaults, locales);
  if (problems.length > 0) throw new Error(`Locales differ from the default:\n${problems.join("\n")}`);
}

const opened: HTMLDialogElement[] = [];
// The element focused before each dialog's showModal, focused again on close (a browser does the same).
const openers = new WeakMap<HTMLDialogElement, HTMLElement>();

function showModal(this: HTMLDialogElement): void {
  if (this.hasAttribute("open")) return;
  if (!this.isConnected) throw new DOMException("The dialog is not in a document.", "InvalidStateError");
  const before = document.activeElement;
  if (before instanceof HTMLElement && before !== document.body) openers.set(this, before);
  this.setAttribute("open", "");
  // jsdom has no `returnValue` either; a browser starts it as "".
  if (!("returnValue" in this)) Object.defineProperty(this, "returnValue", { value: "", configurable: true, writable: true });
  opened.push(this);
  const target = this.querySelector<HTMLElement>("[autofocus]") ?? this.querySelector<HTMLElement>("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])");
  target?.focus();
}

function close(this: HTMLDialogElement, returnValue?: string): void {
  if (!this.hasAttribute("open")) return;
  this.removeAttribute("open");
  const index = opened.indexOf(this);
  if (index !== -1) opened.splice(index, 1);
  if (returnValue !== undefined) this.returnValue = returnValue;
  const opener = openers.get(this);
  openers.delete(this);
  if (opener?.isConnected === true) opener.focus();
  this.dispatchEvent(new Event("close"));
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== "Escape" || event.defaultPrevented) return;
  const top = opened.at(-1);
  // `closedby="none"` turns Escape off in a browser that knows the attribute.
  if (top === undefined || top.getAttribute("closedby") === "none") return;
  if (top.dispatchEvent(new Event("cancel", { cancelable: true }))) top.close();
}

/**
 * jsdom stand-ins for `HTMLDialogElement.prototype.showModal` and `close`, which jsdom lacks: `showModal` sets `open`
 * and focuses the first focusable (or `[autofocus]`) element, `close` clears it, sets `returnValue`, focuses the element
 * that had focus before `showModal` again and fires `close` synchronously (a browser fires it a task later), and Escape
 * on the document fires `cancel` then closes the top modal (not one with `closedby="none"`). Methods the environment already has are left alone. Call it in a `beforeAll` or setup file; the returned
 * function removes what it added.
 */
export function installDialogStandIns(): () => void {
  const proto = HTMLDialogElement.prototype;
  const added: ("showModal" | "close")[] = [];
  if (typeof proto.showModal !== "function") {
    Object.defineProperty(proto, "showModal", { value: showModal, configurable: true, writable: true });
    added.push("showModal");
  }
  if (typeof proto.close !== "function") {
    Object.defineProperty(proto, "close", { value: close, configurable: true, writable: true });
    added.push("close");
  }
  if (added.length > 0) document.addEventListener("keydown", onKeydown);
  return () => {
    for (const name of added) Reflect.deleteProperty(proto, name);
    if (added.length > 0) document.removeEventListener("keydown", onKeydown);
    opened.length = 0;
  };
}
