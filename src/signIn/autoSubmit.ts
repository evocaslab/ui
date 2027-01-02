// A password manager fills and submits a form from its own JavaScript world: sometimes with no `input` event, and
// sometimes with a native `form.submit()`, which fires no `submit` event and cannot be overridden by the page.

import { onBeforeUnmount, onMounted } from "vue";

/** The name of the hidden input that tells one form's native submission from any other. */
export const SUBMIT_MARKER = "ui-submit-of";

const TYPED =
  "textarea, input:not([type=hidden], [type=checkbox], [type=radio], [type=file], [type=submit], [type=button], [type=reset], [type=image], [role=combobox])";

/** Make every `v-model` under `root` hold what its control really shows, before a submit reads it. */
export function readFields(root: Element | null | undefined): void {
  for (const control of root?.querySelectorAll(TYPED) ?? []) control.dispatchEvent(new Event("input", { bubbles: true }));
}

/**
 * Keep a native `form.submit()` on the page: bind the returned `method` to the `<form>` and put a hidden input
 * `SUBMIT_MARKER` with the value `id` in it. Where the browser has the Navigation API the submission is a `navigate`
 * event: it is cancelled and `submit` runs instead. Elsewhere `method="dialog"` outside a `<dialog>` makes the browser
 * drop the submission. Either way no field value reaches the address and the page is not loaded again.
 */
export function useNativeSubmit(id: string, submit: () => void): { method: "post" | "dialog" } {
  const navigation = typeof window !== "undefined" && "navigation" in window ? window.navigation : undefined;
  const take = (event: NavigateEvent): void => {
    if (!event.cancelable || event.formData?.get(SUBMIT_MARKER) !== id) return;
    event.preventDefault();
    submit();
  };
  onMounted(() => navigation?.addEventListener("navigate", take));
  onBeforeUnmount(() => navigation?.removeEventListener("navigate", take));
  return { method: navigation === undefined ? "dialog" : "post" };
}
