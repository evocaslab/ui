import { shallowReactive } from "vue";

import type { FilterOption, FilterOptions, FilterOptionsLoader } from "./listDefinition";
import { logTechnical } from "./userError";

/**
 * The options of a filter whose `options` is a loader. One state per loader function (module cache), so every list
 * and component that shares a definition shares one fetch. The loader runs lazily, at most once until `reload`: when
 * the filters panel opens, or when an active value of the filter (from the URL or a saved view) needs its label.
 */
export interface FilterOptionsState {
  /** The loaded options; undefined until the first load succeeds. */
  options: readonly FilterOption[] | undefined;
  loading: boolean;
  /** The last load's rejection; undefined while loading or after a success. */
  error: unknown;
}

const states = new WeakMap<FilterOptionsLoader, FilterOptionsState>();
const runs = new WeakMap<FilterOptionsLoader, Promise<void>>();

function isLoader(options: FilterOptions | undefined): options is FilterOptionsLoader {
  return typeof options === "function";
}

function stateOf(loader: FilterOptionsLoader): FilterOptionsState {
  let state = states.get(loader);
  if (state === undefined) {
    state = shallowReactive<FilterOptionsState>({ options: undefined, loading: false, error: undefined });
    states.set(loader, state);
  }
  return state;
}

/** The reactive load state of a loader filter; undefined for an array (or no) `options`. Does not start a load. */
export function filterOptionsState(filter: { options?: FilterOptions }): FilterOptionsState | undefined {
  return isLoader(filter.options) ? stateOf(filter.options) : undefined;
}

/**
 * The options of a filter as an array: the array itself, or a loader's result once loaded (reactive: a computed that
 * reads it reruns when the load ends). Undefined when there are no options or they are not loaded yet.
 */
export function filterOptions(filter: { options?: FilterOptions }): readonly FilterOption[] | undefined {
  return isLoader(filter.options) ? stateOf(filter.options).options : filter.options;
}

/** True while a loader filter has no options yet: its values cannot be checked, so they are kept as they are. */
export function optionsPending(filter: { options?: FilterOptions }): boolean {
  return isLoader(filter.options) && stateOf(filter.options).options === undefined;
}

function run(loader: FilterOptionsLoader): Promise<void> {
  const state = stateOf(loader);
  state.loading = true;
  state.error = undefined;
  const done = loader().then(
    (options) => {
      state.options = options;
    },
    (error: unknown) => {
      state.error = error;
      runs.delete(loader);
      logTechnical(error, "filter options");
    },
  );
  const settled = done.finally(() => {
    state.loading = false;
  });
  runs.set(loader, settled);
  return settled;
}

/** Start a loader filter's load unless it ran or runs already; resolves when it settles. No-op for an array. */
export function loadFilterOptions(filter: { options?: FilterOptions }): Promise<void> {
  if (!isLoader(filter.options)) return Promise.resolve();
  return runs.get(filter.options) ?? run(filter.options);
}

/** Load a loader filter's options again (after an error, or to refresh them). No-op for an array. */
export function reloadFilterOptions(filter: { options?: FilterOptions }): Promise<void> {
  if (!isLoader(filter.options)) return Promise.resolve();
  return run(filter.options);
}
