// The search behind `UiAddressSearch` and `UiComboboxField`'s `search`: waits for a pause in typing, calls the app's `search`, and drops an answer that a
// newer query has overtaken.
import { onScopeDispose, shallowRef, type ShallowRef } from "vue";

/** One found place. An app adds its own fields (a point, a postcode) and gets them back on `select`. */
export interface UiAddressResult {
  id: string;
  label: string;
  detail?: string | undefined;
}

export type UiAddressSearchFn<R extends UiAddressResult = UiAddressResult> = (query: string, signal: AbortSignal) => Promise<readonly R[]>;

export type AddressSearchState<R> = { kind: "idle" } | { kind: "loading" } | { kind: "done"; results: readonly R[] } | { kind: "error" };

export interface AddressSearchOptions<R> {
  search: () => (query: string, signal: AbortSignal) => Promise<readonly R[]>;
  delay: () => number;
  minLength: () => number;
}

export interface AddressSearch<R> {
  state: ShallowRef<AddressSearchState<R>>;
  /** Search for `query` after the delay, or `atOnce`; a short query clears the state. */
  run: (query: string, atOnce?: boolean) => void;
  /** Search again for the last query, at once. */
  retry: () => void;
  /** Stop waiting for an answer. */
  cancel: () => void;
}

export function useAddressSearch<R>(options: AddressSearchOptions<R>): AddressSearch<R> {
  const state = shallowRef<AddressSearchState<R>>({ kind: "idle" });
  let timer: ReturnType<typeof setTimeout> | undefined;
  let controller: AbortController | undefined;
  let last = "";

  function cancel(): void {
    clearTimeout(timer);
    controller?.abort();
    if (state.value.kind === "loading") state.value = { kind: "idle" };
  }

  async function ask(): Promise<void> {
    controller = new AbortController();
    const { signal } = controller;
    state.value = { kind: "loading" };
    try {
      const results = await options.search()(last, signal);
      if (!signal.aborted) state.value = { kind: "done", results };
    } catch {
      if (!signal.aborted) state.value = { kind: "error" };
    }
  }

  function run(query: string, atOnce = false): void {
    cancel();
    last = query.trim();
    if (last.length < options.minLength()) {
      state.value = { kind: "idle" };
      return;
    }
    if (atOnce) void ask();
    else timer = setTimeout(() => void ask(), options.delay());
  }

  function retry(): void {
    cancel();
    void ask();
  }

  onScopeDispose(cancel);
  return { state, run, retry, cancel };
}
