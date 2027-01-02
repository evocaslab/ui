import { getCurrentScope, inject, nextTick, onMounted, onScopeDispose, watch } from "vue";
import type { ObjectDirective } from "vue";

import { DEFAULT_WORKING, uiShellConfigKey } from "./shellConfig";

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

interface Announcer {
  say: (text: string | (() => string), wait?: number) => void;
  prepare: () => void;
  stop: () => void;
}

function announcerFor(box: () => Element | null | undefined): Announcer {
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
  const say: Announcer["say"] = (text, wait = WAIT) => {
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
  return { say, prepare, stop };
}

/**
 * Says a text politely to screen readers through one live region that is in the page first and filled later: many
 * readers skip a region that arrives with its text. `box` is the component's element. The returned `say` takes the text,
 * or a function read at the last moment (`""` says nothing), and replaces what this caller said or was about to say.
 * The same words from two callers at once are heard once.
 */
export function useAnnouncer(box: () => Element | null | undefined): Announcer["say"] {
  const { say, prepare, stop } = announcerFor(box);
  onMounted(prepare);
  if (getCurrentScope() !== undefined) onScopeDispose(stop);
  return say;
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

/**
 * Says that a button works ("Save: Working…") when `busy` turns true: `aria-busy` alone is not read. A button whose own
 * label changes with it ("Saving") is said by that label. Work that ends within a moment is not said.
 */
export function useBusySaid(button: () => HTMLElement | null | undefined, busy: () => boolean): void {
  const config = inject(uiShellConfigKey, {});
  const working = (): string => config.text?.working ?? DEFAULT_WORKING;
  const announce = useAnnouncer(button);
  const name = (): string => button()?.getAttribute("aria-label") ?? spokenText(button());
  // Before the DOM update: the label is still the one at rest.
  watch(busy, (now) => {
    const rest = name();
    announce(() => {
      if (!now) return "";
      const label = name();
      if (label === "") return working();
      return label === rest ? `${label}: ${working()}` : label;
    });
  });
}

const spoken = new WeakMap<Element, { announcer: Announcer; words: string }>();

/** What a status line says now; an alert speaks for itself. */
const statusWords = (el: Element): string => (el.getAttribute("role") === "alert" ? "" : spokenText(el));

/**
 * `v-said` on a status line that comes and goes (`<p v-if="…" v-said role="status" aria-live="off">`): its words are
 * said through the shared region, which is in the page first. Without it a reader may skip a line that arrives with its
 * text. `aria-live="off"` keeps the line itself from being read a second time.
 */
export const vSaid: ObjectDirective<Element> = {
  mounted(el) {
    const announcer = announcerFor(() => (el.isConnected ? el : null));
    const words = statusWords(el);
    spoken.set(el, { announcer, words });
    if (words !== "") announcer.say(() => statusWords(el));
  },
  updated(el) {
    const before = spoken.get(el);
    const words = statusWords(el);
    if (before === undefined || before.words === words) return;
    before.words = words;
    before.announcer.say(() => statusWords(el));
  },
  beforeUnmount(el) {
    spoken.get(el)?.announcer.stop();
    spoken.delete(el);
  },
};
