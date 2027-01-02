import type { PageStatus } from "./pageHeader";

/**
 * The `status` of a page template or `UiListState` for a page that loads by one query: a failure wins over loading
 * when there is no data yet, good data already on screen (`{ hasData: true }`) stays `"ready"` when a refresh fails or runs, and
 * `empty` counts only once the data is here. A list made with `useList` has its own status and needs none of this.
 */
export function queryStatus(pending: boolean, failed: boolean, about: boolean | { empty?: boolean; hasData?: boolean } = false): Exclude<PageStatus, "forbidden"> {
  const { empty = false, hasData = false } = typeof about === "boolean" ? { empty: about } : about;
  if (failed) return hasData ? "ready" : "error";
  if (pending) return hasData ? "ready" : "loading";
  return empty ? "empty" : "ready";
}
