/**
 * The fields of a `UiPageForm`: it provides what a `<v-form>` provides (`Symbol.for("vuetify:form")`), so the shared
 * fields and Vuetify's own inputs inside it join, and a submit can run all their rules. Not exported.
 */
import { computed, provide, ref } from "vue";

export interface PageFormFields {
  /** Run every field's rules (they show their messages); false when one fails. A server `error` is not a failed rule. */
  validate: () => Promise<boolean>;
  /** Whether any field joined: without one there is nothing to wait for. */
  any: () => boolean;
}

export function providePageForm(busy: () => boolean): PageFormFields {
  const items = new Map<string | number, () => Promise<readonly string[]>>();
  provide(Symbol.for("vuetify:form"), {
    // The shared fields answer `validateRules`; a Vuetify input's `validate` already answers with its rules alone.
    register: (item: { id: string | number; validate: () => Promise<readonly string[]>; validateRules?: () => Promise<readonly string[]> }) => {
      items.set(item.id, item.validateRules ?? item.validate);
    },
    unregister: (id: string | number) => {
      items.delete(id);
    },
    update: () => undefined,
    items: ref([]),
    errors: ref([]),
    isDisabled: computed(busy),
    isReadonly: ref(false),
    isValidating: ref(false),
    isValid: ref(null),
    validateOn: ref(undefined),
  });
  return {
    validate: async () => (await Promise.all([...items.values()].map((validate) => validate()))).every((errors) => errors.length === 0),
    any: () => items.size > 0,
  };
}
