import { computed, onBeforeUnmount, ref, watch, type ComputedRef, type Ref } from "vue";

export interface ModalStack {
  /** This dialog is the last one opened and still open: the only one Esc may close. */
  isTop: ComputedRef<boolean>;
  /** How many dialogs are open, this one included. */
  depth: ComputedRef<number>;
}

// One list for the page: a dialog opened over another sits above it, whoever opened it.
const stack = ref<symbol[]>([]);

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
