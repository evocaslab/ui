/** What the full list (`useList`) and the small one (`useListWidget`) both take and show, apart from either engine. */
import type { Ref } from "vue";

/** The rows an app's data layer gives a list, how many match, and the request state. */
export interface ListRowsSource<R> {
  rows: Ref<readonly R[]>;
  /**
   * Rows matching the query over all pages. Optional when cursor paging with `hasMore`; without it, export needs
   * `exportAdapter` (only the server can count).
   */
  total?: Ref<number>;
  loading?: Ref<boolean>;
  error?: Ref<unknown>;
}

export type ListStatus = "loading" | "error" | "empty" | "no-results" | "ready";
