import { computed, onBeforeUnmount, ref, watch, type ComputedRef, type Ref } from "vue";

export interface ModalStack {
  /** This dialog is the last one opened and still open: the only one Esc may close. */
  isTop: ComputedRef<boolean>;
  /** How many dialogs are open, this one included. */
  depth: ComputedRef<number>;
}

// One list for the page: a dialog opened over another sits above it, whoever opened it.
const stack = ref<symbol[]>([]);

/** Body children this module made `inert`, so only they are restored when the last modal closes. */
const madeInert = new Set<Element>();

/**
 * While a modal is open the page behind it is `inert`: no focus, no clicks, and out of the accessibility tree (so a
 * screen reader and axe do not read its banner or sections beside the dialog's own). Overlays live in Vuetify's
 * `.v-overlay-container`, a body child of its own, which stays live.
 */
function restoreInert(): void {
  for (const element of madeInert) element.removeAttribute("inert");
  madeInert.clear();
}

/**
 * Everything but the open modals and the path to them: the siblings of every ancestor of `.v-overlay-container`, of an
 * open native `<dialog>` (which may sit deep inside the page) and of a hand-made `aria-modal="true"` element get
 * `inert`; the dialog itself and its content do not.
 */
function applyInert(): void {
  if (typeof document === "undefined") return;
  restoreInert();
  if (stack.value.length === 0) return;
  // `keep`: each modal root and its ancestors; `parents`: only the ancestors, whose other children are made inert (a
  // modal root's own children are the dialogs and stay live).
  const keep = new Set<Element>();
  const parents = new Set<Element>([document.body]);
  // An `aria-modal` inside an overlay or a dialog is left out: it is live already, and listing it would make its
  // siblings (the scrim) inert.
  const handMade = [...document.querySelectorAll('[aria-modal="true"]')].filter(
    (element) => element.closest(".v-overlay-container, dialog") === null,
  );
  for (const modal of [...document.querySelectorAll(".v-overlay-container, dialog"), ...handMade]) {
    keep.add(modal);
    for (let node = modal.parentElement; node && node !== document.body; node = node.parentElement) {
      keep.add(node);
      parents.add(node);
    }
  }
  for (const node of parents) {
    for (const child of node.children) {
      if (keep.has(child) || child.matches("script, style, link") || child.hasAttribute("inert")) continue;
      child.setAttribute("inert", "");
      madeInert.add(child);
    }
  }
}
// Restoring is immediate (focus goes back to the opener right after); applying runs after the flush, so a dialog's
// own watcher has read the opener first.
// A native `<dialog>` gives focus back to its opener when it closes, before the page is live again, and the browser
// skips an inert element: the opener seen when the first modal opened is focused once the page is restored.
let firstOpener: HTMLElement | null = null;
watch(
  stack,
  (now, before) => {
    if (now.length === 0) {
      restoreInert();
      const active = document.activeElement;
      // Focus is "lost" on the body, or still on a control of the dialog that just closed.
      const lost = active === null || active === document.body || active.closest("dialog:not([open])") !== null;
      if (firstOpener?.isConnected && lost) firstOpener.focus({ preventScroll: true });
      firstOpener = null;
      return;
    }
    if (before.length === 0) {
      const active = document.activeElement;
      firstOpener = active instanceof HTMLElement && active !== document.body ? active : null;
    }
    setTimeout(applyInert, 0);
  },
  { flush: "sync" },
);

/**
 * Register a dialog in the page-wide stack of open modals while `open` is true. `MovableDialog` does this itself;
 * use it for a hand-made modal so Esc and the focus rules agree with the library's dialogs. Its element carries
 * `aria-modal="true"`, or it is made `inert` with the page. Its focus is the caller's: move it in and back, and over
 * a `v-dialog` stop the Tab keydown on the modal, or Vuetify's focus trap takes the focus back.
 */
export function useModalStack(open: Ref<boolean>): ModalStack {
  const id = Symbol("modal");
  const remove = (): void => {
    stack.value = stack.value.filter((entry) => entry !== id);
  };
  watch(
    open,
    (isOpen) => {
      remove();
      if (isOpen) stack.value = [...stack.value, id];
    },
    { immediate: true, flush: "sync" },
  );
  onBeforeUnmount(remove);
  return {
    isTop: computed(() => stack.value.at(-1) === id),
    depth: computed(() => stack.value.length),
  };
}
