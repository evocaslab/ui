// The step-up an app's request layer asks for: one dialog at a time, shared by every request that waits for it.
import { shallowReactive } from "vue";

import type { StepUpMethod } from "../credentials/credentials";

export interface StepUp {
  /** What `UiStepUpHost` shows; read only. */
  readonly state: { readonly open: boolean; readonly methods: readonly StepUpMethod[] };
  /** Ask for a fresh proof: `true` once proven, `false` when the person closes the dialog or has no method. */
  request: () => Promise<boolean>;
  /** Called by `UiStepUpHost`: close the dialog and answer every waiting request. */
  finish: (proven: boolean) => void;
}

/** `methods` asks the app which proofs this person can give, each time a request starts. */
export function createStepUp(methods: () => Promise<readonly StepUpMethod[]>): StepUp {
  const state = shallowReactive<{ open: boolean; methods: readonly StepUpMethod[] }>({ open: false, methods: [] });
  let waiting: Promise<boolean> | undefined;
  let answer: ((proven: boolean) => void) | undefined;

  async function ask(): Promise<boolean> {
    state.methods = await methods();
    if (state.methods.length === 0) return false;
    return new Promise<boolean>((resolve) => {
      answer = resolve;
      state.open = true;
    });
  }

  return {
    state,
    request: () => {
      waiting ??= ask().finally(() => {
        waiting = undefined;
      });
      return waiting;
    },
    finish: (proven) => {
      state.open = false;
      answer?.(proven);
      answer = undefined;
    },
  };
}
