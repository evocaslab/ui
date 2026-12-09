// The selected tab of a page kept in the address (`?tab=history`), so a reload and a shared link open the same tab.
// An unknown or missing value is the first tab, which is left out of the address. Without a router (a unit test, a
// story) it is plain state: the route is injected, not imported, so a page needs no router to mount. The tab is
// written with `replace`: switching a view of one page is not a navigation, Back leaves the page.
import { inject, ref, watch } from "vue";
import type { Ref } from "vue";
import { routeLocationKey, routerKey } from "vue-router";

export interface UiTabItem {
  id: string;
  label: string;
  /** An MDI path. */
  icon?: string;
  /** A short mark beside the label, such as a count or "recommended". */
  badge?: string;
}

const first = (value: unknown): unknown => (Array.isArray(value) ? value[0] : value);

/** Call in `setup`. `ids` are the tab ids; the first is the default. `key` is the query key (default `tab`). */
export function useTabQuery<T extends string>(ids: readonly T[], key = "tab"): Ref<T> {
  const route = inject(routeLocationKey, null);
  const router = inject(routerKey, null);
  const fallback = ids[0] as T;
  const parse = (value: unknown): T => ids.find((id) => id === value) ?? fallback;
  const tab = ref(parse(first(route?.query[key]))) as Ref<T>;

  watch(tab, (id) => {
    if (route === null || router === null || parse(first(route.query[key])) === id) return;
    const rest = Object.fromEntries(Object.entries(route.query).filter(([k]) => k !== key));
    void router.replace({ path: route.path, query: id === fallback ? rest : { ...rest, [key]: id } });
  });
  if (route !== null) {
    watch(
      () => first(route.query[key]),
      (value) => {
        tab.value = parse(value);
      },
    );
  }
  return tab;
}
