import { getCurrentScope, nextTick, onMounted, onScopeDispose } from "vue";

/** A reader needs the region in the page a moment before the text, and the text there long enough to be read. */
const WAIT = 100;
const KEEP = 7000;

/** The live region of the page, or of the modal dialog around `el` (a reader hears nothing from behind a modal). */
function regionFor(el: Element): Element {
  const host = el.closest('dialog, [role="dialog"], [role="alertdialog"], [aria-modal="true"]') ?? el.ownerDocument.body;
  const old = host.querySelector(":scope > [data-ui-announcer]");
  if (old !== null) return old;
  const region = el.ownerDocument.createElement("div");
  region.dataset.uiAnnouncer = "";
  region.setAttribute("aria-live", "polite");
  Object.assign(region.style, { position: "absolute", top: "0", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap" });
  host.append(region);
  return region;
}

/**
 * Says a text politely to screen readers through one live region that is in the page first and filled later: many
 * readers skip a region that arrives with its text. `box` is the component's element. The returned `say` takes the text,
 * or a function read at the last moment (`""` says nothing), and replaces what this caller said or was about to say.
 * The same words from two callers at once are heard once.
 */
export function useAnnouncer(box: () => Element | null | undefined): (text: string | (() => string), wait?: number) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let line: Element | undefined;
  const prepare = (): void => {
    const el = box();
    if (el) regionFor(el);
  };
  const stop = (): void => {
    clearTimeout(timer);
    line?.remove();
  };
  onMounted(prepare);
  if (getCurrentScope() !== undefined) onScopeDispose(stop);

  return (text, wait = WAIT) => {
    stop();
    void nextTick(prepare);
    timer = setTimeout(() => {
      const el = box();
      const words = typeof text === "string" ? text : text();
      if (!el || words === "") return;
      const region = regionFor(el);
      if ([...region.children].some((other) => other.textContent === words)) return;
      const added = el.ownerDocument.createElement("div");
      added.textContent = words;
      region.append(added);
      line = added;
      setTimeout(() => {
        added.remove();
      }, KEEP);
    }, wait);
  };
}

/** The words of `el` as one line, without its buttons and what is hidden from screen readers. */
export function spokenText(el: Element | null | undefined): string {
  if (!el) return "";
  const copy = el.cloneNode(true) as Element;
  for (const part of copy.querySelectorAll('button, [aria-hidden="true"], [hidden]')) part.remove();
  const texts = el.ownerDocument.createTreeWalker(copy, 4 /* NodeFilter.SHOW_TEXT */);
  const words: string[] = [];
  while (texts.nextNode()) words.push(texts.currentNode.textContent ?? "");
  return words.join(" ").replace(/\s+/gu, " ").trim();
}
