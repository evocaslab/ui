// One call at a time with its busy flag and its message; a cancelled passkey prompt is a state, not an error.
import { computed, ref, shallowRef, type ComputedRef, type Ref } from "vue";

import { passkeyPromptCancelled } from "../credentials/webauthn";

export interface AsyncAction {
  busy: Ref<boolean>;
  /** The app's message for the last failure; computed, so it follows the app's language. */
  error: ComputedRef<string | undefined>;
  cancelled: Ref<boolean>;
  clear: () => void;
  run: (work: () => Promise<void>) => Promise<void>;
}

export function useAsyncAction(errorText: (error: unknown) => string, onError?: (error: unknown) => void): AsyncAction {
  const busy = ref(false);
  const failure = shallowRef<{ error: unknown }>();
  const cancelled = ref(false);
  const error = computed(() => (failure.value === undefined ? undefined : errorText(failure.value.error)));

  function clear(): void {
    failure.value = undefined;
    cancelled.value = false;
  }

  async function run(work: () => Promise<void>): Promise<void> {
    if (busy.value) return;
    busy.value = true;
    clear();
    try {
      await work();
    } catch (caught) {
      if (passkeyPromptCancelled(caught)) cancelled.value = true;
      else {
        failure.value = { error: caught };
        onError?.(caught);
      }
    } finally {
      busy.value = false;
    }
  }

  return { busy, error, cancelled, clear, run };
}
