import { inject, onBeforeUnmount, ref, watch, type InjectionKey, type Ref } from "vue";

/** Delays of the hidden menu's hover reveal, in ms. One place; a test or an app provides its own with `revealDelaysKey`. */
export interface RevealDelays {
  /** Pointer on the menu button until the panel opens. */
  open: number;
  /** Pointer off the button and the panel until the panel closes. */
  close: number;
}
export const REVEAL_DELAYS: RevealDelays = { open: 150, close: 300 };
export const revealDelaysKey: InjectionKey<RevealDelays> = Symbol("ui-nav-reveal-delays");

/** What opened the panel: a hover or the keyboard focus (both transient), or a click or tap (stays until closed). */
export type RevealSource = "hover" | "focus" | "click";

export interface NavRevealOptions {
  /** The reveal applies (wide, `hidden` mode). */
  active: Ref<boolean>;
  open: Ref<boolean>;
  show: (source: RevealSource) => void;
  hide: () => void;
  /** True for a node inside the menu button or the panel. */
  inside: (node: EventTarget | null) => boolean;
}

/** One pending action at a time: a new `later` replaces the old one. */
function useDelay() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  function cancel(): void {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  }
  function later(run: () => void, ms: number): void {
    cancel();
    timer = setTimeout(run, ms);
  }
  onBeforeUnmount(cancel);
  return { cancel, later };
}

/** While `on` is true, Escape anywhere and a press outside the menu call `hide`. */
function useDismiss(on: () => boolean, options: NavRevealOptions): void {
  const onPress = (event: Event): void => {
    if (!options.inside(event.target)) options.hide();
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape") options.hide();
  };
  watch(
    on,
    (listening, _before, onCleanup) => {
      if (!listening) return;
      document.addEventListener("pointerdown", onPress, true);
      document.addEventListener("keydown", onKey);
      onCleanup(() => {
        document.removeEventListener("pointerdown", onPress, true);
        document.removeEventListener("keydown", onKey);
      });
    },
    { immediate: true },
  );
}

/**
 * Hover and focus reveal of the hidden menu: opens after `open` ms on the button, closes `close` ms after the pointer
 * left the button and the panel (so the way from the icon into the panel does not close it). Touch has no hover: a tap
 * is a click. Escape and a press outside close it.
 */
export function useNavReveal(options: NavRevealOptions) {
  const delays = inject(revealDelaysKey, REVEAL_DELAYS);
  const { cancel, later } = useDelay();
  const source = ref<RevealSource | null>(null);
  let pressed = false;
  let restoring = false; // the shell gives the focus back to the button, which must not reopen the panel
  useDismiss(() => options.open.value && options.active.value, options);

  const hovers = (event: PointerEvent): boolean => options.active.value && event.pointerType !== "touch";
  function enter(event: PointerEvent): void {
    if (!hovers(event)) return;
    cancel();
    if (!options.open.value) later(() => options.show("hover"), delays.open);
  }
  function leave(event: PointerEvent): void {
    if (!hovers(event)) return;
    cancel();
    if (options.open.value && source.value === "hover") later(options.hide, delays.close);
  }
  function focus(): void {
    const mouse = pressed;
    pressed = false;
    if (!options.active.value || mouse || restoring || options.open.value) return;
    cancel();
    options.show("focus");
  }
  function focusout(event: FocusEvent): void {
    if (options.open.value && source.value === "focus" && !options.inside(event.relatedTarget)) options.hide();
  }
  /** A click on an open panel that a hover or the focus opened keeps it open (Enter on the focused button). */
  function pin(): boolean {
    cancel();
    pressed = false;
    if (!options.open.value || source.value === "click" || source.value === null) return false;
    source.value = "click";
    return true;
  }
  function restoreFocus(button: HTMLElement | null): void {
    restoring = true;
    button?.focus();
    restoring = false;
  }
  return { source, enter, leave, press: () => void (pressed = true), focus, focusout, pin, cancel, restoreFocus };
}
