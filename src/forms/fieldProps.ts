import type { UiFieldRule } from "./useFieldRules";

/**
 * The props every field of the kit takes, with the same meaning; `T` is what its rules get. A field adds its own beside
 * them. `disabled`, `readonly`, `required`, `name` and `id` are attributes: they go to the field's control.
 */
export interface UiFieldProps<T = unknown> {
  label: string;
  /** One line under the field, always visible and part of its description. */
  hint?: string | undefined;
  /** A message from outside (the server's answer): it marks the field wrong and wins over the rules' messages. */
  error?: string | undefined;
  /** Several such messages; a list that is not empty wins over `error`. */
  errors?: string[] | undefined;
  /** Mark the field wrong without a message. */
  invalid?: boolean;
  /** With rules (`[]` counts) the field joins the surrounding `<v-form>`; without them it stays out of it. */
  rules?: readonly UiFieldRule<T>[] | undefined;
  /** When the rules run: Vuetify's `validate-on` words; default: the surrounding form's, else `input`. */
  validateOn?: string | undefined;
}

/** The outside messages of a field: `errors` when it has any, else `error`. */
export function givenMessages(props: Pick<UiFieldProps, "error" | "errors">): readonly string[] {
  if (props.errors !== undefined && props.errors.length > 0) return props.errors;
  return props.error ? [props.error] : [];
}
