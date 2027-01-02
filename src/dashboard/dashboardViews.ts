// A list's saved views as dashboard tiles, and the dashboard as the place a views menu adds them to.
import { effectScope, markRaw, watch, type ComputedRef } from "vue";
import type { RouteLocationRaw } from "vue-router";

import type { ListDefinition, ListQuery } from "../lists/listDefinition";
import type { SavedViewsStore } from "../lists/savedViews";
import type { ListWidgetSource } from "../lists/widgetLoads";
import DashboardViewTile from "./DashboardViewTile.vue";
import type { DashboardDefinition } from "./layout";
import { useDashboard, type DashboardStore } from "./useDashboard";
import type { DashboardTarget, DashboardViewList } from "./viewTiles";

export interface ViewListOptions<R> {
  definition: ListDefinition<R>;
  /** Names the list in each tile's title ("Orders: Late"). */
  label: string;
  /** Where the list's views are kept: the same store as the list page; this browser without one. */
  store?: SavedViewsStore;
  /** Called once per tile with the query to ask for, as `useListWidget`'s `source` function. */
  source: (query: ComputedRef<ListQuery>) => ListWidgetSource<R>;
  /** The full page's route: the tile then links to it with the view's filter and sort. */
  to?: RouteLocationRaw;
  /** Takes a plain click on a row. */
  navigate?: (href: string) => void;
  /** Load the rows again, for Retry. */
  refresh?: () => unknown;
}

/** The saved views of one list, ready for `useDashboard`'s `views`. */
export function dashboardViews<R>(options: ViewListOptions<R>): DashboardViewList {
  const list = { id: options.definition.id, label: options.label, component: markRaw(DashboardViewTile), options };
  return markRaw(list);
}

/**
 * Where "Add to dashboard" puts a tile. Each add reads the store anew and drops its copy, so it cannot write over what
 * the dashboard page saved in the meantime.
 */
export function dashboardTarget(definition: DashboardDefinition, options: { views: readonly DashboardViewList[]; store?: DashboardStore }): DashboardTarget {
  return {
    listIds: options.views.map((list) => list.id),
    async add(listId, name, { show, newName }) {
      const scope = effectScope(true);
      // The store's writes, kept so that a refused one is not reported as "added".
      const written: unknown[] = [];
      const given = options.store;
      const store: DashboardStore | undefined =
        given === undefined
          ? undefined
          : {
              // By name, not spread: an app's store may be a class instance.
              read: (id) => given.read(id),
              ...(given.readDefault === undefined ? {} : { readDefault: (id: string) => given.readDefault?.(id) ?? null }),
              ...(given.writeDefault === undefined ? {} : { writeDefault: (id: string, name: string | null) => given.writeDefault?.(id, name) }),
              write(id, entries, version) {
                const result = given.write(id, entries, version);
                written.push(result);
                return result;
              },
            };
      try {
        const dashboard = scope.run(() => useDashboard(definition, { views: options.views, ...(store === undefined ? {} : { store }) }));
        if (dashboard === undefined) return;
        await new Promise<void>((resolve, reject) => {
          const settle = (): void => {
            if (dashboard.ready.value) resolve();
            else if (dashboard.error.value !== null) reject(new Error("the saved dashboards could not be read", { cause: dashboard.error.value }));
          };
          scope.run(() => watch([dashboard.ready, dashboard.error], settle));
          settle();
        });
        dashboard.addView({ listId, name, show, newName });
        await Promise.all(written);
      } finally {
        scope.stop();
      }
    },
  };
}
