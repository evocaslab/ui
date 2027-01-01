/** One choice of `UiSelectField`: its `value` is a string or a number, and the model keeps that type. */
export interface UiSelectOption<T extends string | number = string | number> {
  value: T;
  title: string;
  disabled?: boolean | undefined;
}

/** The options of `UiComboboxField` from a server: `query` is the typed text (`""` on opening), `signal` aborts an overtaken call. */
export type UiComboboxSearch<T extends string | number = string | number> = (query: string, signal: AbortSignal) => Promise<readonly UiSelectOption<T>[]>;
