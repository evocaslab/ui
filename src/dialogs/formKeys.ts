/**
 * Ctrl+Enter or Cmd+Enter: submit from any field, including a multi-line one where plain Enter adds a line. Not while
 * an input method (IME) composes: that Enter confirms the composed text.
 */
export function isSubmitShortcut(event: KeyboardEvent): boolean {
  return event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.isComposing;
}

/** What `focusFirstError` needs of a form: Vuetify's `VForm` instance (its `validate()`) fits. */
export interface ValidatingForm {
  validate: () => Promise<{ valid: boolean | null; errors: readonly { id: string | number }[] }>;
}

/**
 * Validate `form` (its fields show their messages) and, when it is invalid, focus the first field in error, so a
 * submit with errors lands on the field to fix. Returns whether the form may be submitted; no form counts as valid.
 */
export async function focusFirstError(form: ValidatingForm | undefined | null): Promise<boolean> {
  if (form === undefined || form === null) return true;
  const { valid, errors } = await form.validate();
  if (valid !== false) return true;
  const first = errors[0];
  if (first !== undefined) fieldInError(form, String(first.id))?.focus();
  return false;
}

/**
 * The control a form's error `id` stands for. Vuetify reports a field with a `name` under that name, not its DOM id, so
 * the name is looked up first, inside the form only (a `VForm` has `$el`).
 */
function fieldInError(form: ValidatingForm & { $el?: unknown }, id: string): HTMLElement | null | undefined {
  const root = form.$el instanceof Element ? form.$el : undefined;
  const controls = root?.querySelectorAll<HTMLElement>("input:not([type=hidden]), textarea, select") ?? [];
  return Array.from(controls).find((control) => control.getAttribute("name") === id) ?? document.getElementById(id);
}

/**
 * Focus the first enabled field inside `root` (a form), unless something in it already has the focus. A field marked
 * `data-first-focus` wins over an earlier one (a choice of method above the field to type in).
 */
export function focusFirstField(root: HTMLElement | undefined | null): void {
  if (root === undefined || root === null || root.contains(document.activeElement)) return;
  const marked = root.querySelector<HTMLElement>("input[data-first-focus], [data-first-focus] input");
  (marked ?? root.querySelector<HTMLElement>("input:not([type=hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled])"))?.focus();
}
