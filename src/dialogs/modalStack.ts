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
 * Everything but the open modals and the path to them: the siblings of every ancestor of `.v-overlay-container` and of
 * an open native `<dialog>` (which may sit deep inside the page) get `inert`; the dialog itself and its content do not.
 */
function applyInert(): void {
  if (typeof document === "undefined") return;
  restoreInert();
  if (stack.value.length === 0) return;
  const keep = new Set<Element>();
  for (const modal of document.querySelectorAll(".v-overlay-container, dialog[open]")) {
    for (let node: Element | null = modal; node && node !== document.body; node = node.parentElement) keep.add(node);
  }
  for (const node of [document.body, ...keep]) {
    for (const child of node.children) {
      if (keep.has(child) || child.matches("script, style, link") || child.hasAttribute("inert")) continue;
      child.setAttribute("inert", "");
      madeInert.add(child);
    }
  }
}
// Restoring is immediate (focus goes back to the opener right after); applying runs after the flush, so a dialog's
// own watcher has read the opener first.
watch(
  stack,
  () => {
    if (stack.value.length === 0) restoreInert();
    else setTimeout(applyInert, 0);
  },
  { flush: "sync" },
);

/**
 * Register a dialog in the page-wide stack of open modals while `open` is true. `MovableDialog` does this itself;
 * use it for a hand-made modal so Esc and the focus rules agree with the library's dialogs.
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
