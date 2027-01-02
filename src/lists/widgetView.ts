/** What `UiListWidget` and a `UiStatCard` with a list say and link to alike: the filters, the page and the rows' time. */
import { computed, inject, type ComputedRef } from "vue";
import { routerKey, type LocationQuery, type RouteLocationRaw } from "vue-router";

import { uiRelativeTimeDefaultsKey, useNow } from "../shell/relativeTime";
import type { ActiveFilter } from "./listQuery";
import { fmt, useListText } from "./listText";
import type { ListWidget } from "./useListWidget";

/** "Filtered by Status: Open; Search: piano", or "" when nothing narrows the rows. */
export function useFilterNote(active: () => readonly ActiveFilter[]): ComputedRef<string> {
  const text = useListText();
  return computed(() => {
    const filters = active().map((f) => (f.text === "" ? f.label : `${f.label}: ${f.text}`));
    return filters.length === 0 ? "" : fmt(text.widgetFilteredBy, { filters: filters.join("; ") });
  });
}

/** The full page at `to` with the list's filter and sort; undefined without a list, `to` or a router. */
export function useWidgetPage(
  list: () => ListWidget | undefined,
  to: () => RouteLocationRaw | undefined,
): ComputedRef<{ path: string; hash: string; query: LocationQuery } | undefined> {
  const router = inject(routerKey, null);
  return computed(() => {
    const shown = list();
    const target = to();
    if (shown === undefined || target === undefined || router === null) return undefined;
    const { path, query, hash } = router.resolve(target);
    return { path, hash, query: shown.pageQuery(query) };
  });
}

/** `updated` is the time of rows that are current; `outdated` says that the last refresh failed. Either may be "". */
export function useWidgetTimes(list: () => ListWidget | undefined): { updated: ComputedRef<string>; outdated: ComputedRef<string> } {
  const text = useListText();
  const times = inject(uiRelativeTimeDefaultsKey, {});
  const now = useNow();
  /** "14:05", with the day when that is not today. */
  function clock(at: Date): string {
    const locale = times.locale ?? (typeof document === "undefined" ? undefined : document.documentElement.lang || undefined);
    const zone = times.timeZone === undefined ? {} : { timeZone: times.timeZone };
    const isToday = at.toLocaleDateString("en", zone) === new Date(now.value).toLocaleDateString("en", zone);
    return at.toLocaleString(locale, { ...zone, ...(isToday ? {} : { day: "numeric", month: "short" }), hour: "2-digit", minute: "2-digit" });
  }
  const updated = computed(() => {
    const shown = list();
    const at = shown?.updatedAt.value ?? null;
    return at === null || shown?.stale.value === true || shown?.status.value !== "ready" ? "" : fmt(text.widgetUpdated, { time: clock(at) });
  });
  const outdated = computed(() => {
    const shown = list();
    if (shown?.stale.value !== true) return "";
    const at = shown.updatedAt.value;
    return at === null ? text.stale : fmt(text.widgetNotUpdated, { time: clock(at) });
  });
  return { updated, outdated };
}
