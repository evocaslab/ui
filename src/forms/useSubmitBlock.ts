import { computed, onBeforeUnmount, onMounted, watch } from "vue";
import type { Ref } from "vue";

import { useFieldRules } from "./useFieldRules";

/**
 * Holds a form's submit while a typed box is wrong (`message()` is not empty): the model still has the old value, so a
 * save would store it silently. A `<v-form>` or `UiPageForm` asks its fields; a plain form is stopped before its own
 * handler runs, and the box (`inputId`) takes focus. `invalid` hears every change, and `false` on unmount.
 */
export function useSubmitBlock(options: {
  model: Ref<unknown>;
  inputId: string;
  root: Readonly<Ref<HTMLElement | null>>;
  message: () => string | undefined;
  invalid: (invalid: boolean) => void;
}): void {
  const { model, inputId, root, message, invalid } = options;
  const bad = computed(() => message() !== undefined);
  watch(bad, (value) => {
    invalid(value);
  });
  const blocking = (): string[] => {
    const text = message();
    return text === undefined ? [] : [text];
  };
  useFieldRules(model, () => undefined, { id: inputId, external: blocking, blocking });

  let form: HTMLFormElement | null = null;
  function onSubmit(event: Event): void {
    if (!bad.value) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    document.getElementById(inputId)?.focus();
  }
  onMounted(() => {
    // `UiPageForm` asks its fields itself and then shows every field's error, so it is left alone.
    form = root.value?.closest("form:not(.ui-page__form)") ?? null;
    form?.addEventListener("submit", onSubmit, true);
  });
  onBeforeUnmount(() => {
    form?.removeEventListener("submit", onSubmit, true);
    invalid(false);
  });
}
