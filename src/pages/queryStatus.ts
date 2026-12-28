import type { PageStatus } from "./pageHeader";

/**
 * The `status` of a page template or `UiListState` for a page that loads by one query: a failure wins over loading, and
 * `empty` counts only once the data is here. A list made with `useList` has its own status and needs none of this.
 */
export function queryStatus(pending: boolean, failed: boolean, empty = false): Exclude<PageStatus, "forbidden"> {
  if (failed) return "error";
  if (pending) return "loading";
  return empty ? "empty" : "ready";
}
