import { computed, ref, toValue, watch, type ComputedRef, type MaybeRefOrGetter, type Ref } from "vue";

import { useModalStack } from "./modalStack";
import { useScrollLock } from "./scrollLock";

export interface NativeDialogOptions {
  /** Lock page scroll while the dialog is open (`useScrollLock`). Default true: `showModal` does not stop the page scrolling. */
  lockScroll?: boolean;
  /**
   * Only an explicit close ends the dialog (a button, `close`, the `open` flag): Escape and a backdrop click do not.
   * The dialog gets `closedby="none"` (no Escape, no light dismiss where the browser knows the attribute) and its
   * `cancel` event is cancelled (Escape in a browser that does not). Default false; a ref or getter can change it.
   */
  persistent?: MaybeRefOrGetter<boolean>;
}

export interface NativeDialog {
  /** The open flag: a v-model the dialog follows, and set false when the dialog closes itself (Esc, a `method="dialog"` form). */
  open: Ref<boolean>;
  /** Open as a modal (`showModal`). */
  show: () => void;
  /** Close; `returnValue` lands on the element's `returnValue`. */
  close: (returnValue?: string) => void;
  /** The last value the dialog closed with (a `method="dialog"` button's value, or the one given to `close`). */
  returnValue: Readonly<Ref<string>>;
  /** This dialog is the top one of the page's modal stack (`useModalStack`). */
  isTop: ComputedRef<boolean>;
}

/** While `persistent()` is true: `closedby="none"` on the dialog (the owner's value comes back after) and `cancel` cancelled. */
function usePersistent(element: Readonly<Ref<HTMLDialogElement | null | undefined>>, persistent: () => boolean): void {
  function onCancel(event: Event): void {
    if (persistent()) event.preventDefault();
  }

  // The `closedby` value the owner set, put back when the dialog stops being persistent (undefined: none was saved).
  let ownClosedBy: string | null | undefined;
  function restoreClosedBy(dialog: HTMLDialogElement): void {
    if (ownClosedBy === undefined) return;
    if (ownClosedBy === null) dialog.removeAttribute("closedby");
    else dialog.setAttribute("closedby", ownClosedBy);
    ownClosedBy = undefined;
  }

  watch(
    [element, persistent],
    ([dialog, isPersistent], [previous]) => {
      if (previous && previous !== dialog) {
        previous.removeEventListener("cancel", onCancel);
        restoreClosedBy(previous);
      }
      if (!dialog) return;
      dialog.addEventListener("cancel", onCancel);
      if (!isPersistent) {
        restoreClosedBy(dialog);
        return;
      }
      if (ownClosedBy === undefined) ownClosedBy = dialog.getAttribute("closedby");
      dialog.setAttribute("closedby", "none");
    },
    { immediate: true, flush: "sync" },
  );
}

/**
 * Drives a native `<dialog>` element ref: `open` true opens it with `showModal()`, false closes it, and the dialog
 * closing itself (Escape, which fires `cancel` then `close`, or a `method="dialog"` form) sets `open` false. Pass the
 * owner's v-model ref (`defineModel`) as `open` to sync with it. The dialog joins the page's modal stack and locks page
 * scroll while open; `persistent` keeps it open on Escape and a backdrop click. The browser moves focus in on open and
 * back to the opener on close; jsdom has neither `showModal` nor `close`, see `installDialogStandIns` from
 * `@evocaslab/ui/testing`.
 */
export function useNativeDialog(
  element: Readonly<Ref<HTMLDialogElement | null | undefined>>,
  open: Ref<boolean> = ref(false),
  options: NativeDialogOptions = {},
): NativeDialog {
  const returnValue = ref("");
  const { isTop } = useModalStack(open);
  useScrollLock(() => open.value && options.lockScroll !== false);

  function onClose(): void {
    const dialog = element.value;
    if (dialog) returnValue.value = dialog.returnValue;
    open.value = false;
  }

  watch(
    element,
    (dialog, previous) => {
      previous?.removeEventListener("close", onClose);
      dialog?.addEventListener("close", onClose);
    },
    { immediate: true, flush: "sync" },
  );

  usePersistent(element, () => toValue(options.persistent) === true);

  watch(
    [open, element],
    ([isOpen, dialog]) => {
      if (!dialog) return;
      if (isOpen && !dialog.open) dialog.showModal();
      else if (!isOpen && dialog.open) dialog.close();
    },
    { immediate: true, flush: "post" },
  );

  return {
    open,
    show: () => {
      open.value = true;
    },
    close: (value?: string) => {
      const dialog = element.value;
      if (dialog?.open) dialog.close(value);
      else open.value = false;
    },
    returnValue: computed(() => returnValue.value),
    isTop,
  };
}
