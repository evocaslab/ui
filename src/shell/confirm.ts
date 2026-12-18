import { reactive } from "vue";

export interface ConfirmRequest {
  title?: string;
  message?: string;
  /** What the action is applied to ("Report 12"): shown on its own line and part of the confirm button's name. */
  target?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Focus lands on Cancel, so a reflexive Enter does not delete anything. */
  destructive?: boolean;
  /** Risky but not destructive: the same safe focus on Cancel, a warning icon and a warning-coloured confirm button. */
  warning?: boolean;
  subtitle?: string;
  /** Title icon (a CSS class such as `mdi-delete`); a destructive question has a warning icon otherwise. */
  icon?: string;
  /** Colour of the title icon (a theme colour name); warning by default on a warning question. */
  iconColor?: string;
  confirmIcon?: string;
}

export interface ConfirmState {
  open: boolean;
  request: ConfirmRequest;
}

export interface Confirm {
  state: ConfirmState;
  confirm: (request?: ConfirmRequest) => Promise<boolean>;
  /** The host calls this with the user's answer. */
  answer: (value: boolean) => void;
}

/** A promise-based confirmation, independent of any component; `UiConfirmHost` shows it. */
export function createConfirm(): Confirm {
  const state = reactive<ConfirmState>({ open: false, request: {} });
  let pending: ((value: boolean) => void) | undefined;

  function answer(value: boolean): void {
    state.open = false;
    const resolve = pending;
    pending = undefined;
    resolve?.(value);
  }

  function confirm(request: ConfirmRequest = {}): Promise<boolean> {
    pending?.(false); // a second question replaces an unanswered one: that one counts as "no"
    return new Promise<boolean>((resolve) => {
      pending = resolve;
      state.request = request;
      state.open = true;
    });
  }
  return { state, confirm, answer };
}

const shared = createConfirm();

/** `const { confirm } = useConfirm(); if (await confirm({ title: "Delete report?", target: "Report 12", destructive: true })) remove()`. */
export function useConfirm(): { confirm: Confirm["confirm"] } {
  return { confirm: shared.confirm };
}

/** The shared instance the default `UiConfirmHost` shows. */
export function sharedConfirm(): Confirm {
  return shared;
}
