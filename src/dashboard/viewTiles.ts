// Dashboard tiles made from a list's saved views. A tile is a widget id, `view:<show>:<list id>/<view name>`, so the
// saved layout keeps its shape and a version that does not know the list keeps the tile. Pure, and imports nothing of
// the lists: a dashboard without tiles must not load them.
import type { Component, InjectionKey } from "vue";

import type { DashboardDefinition, DashboardLayout, DashboardWidget } from "./layout";

/** What a tile shows: the total of the view's query, or also its top rows. */
export type ViewTileShow = "count" | "rows";

/** A list whose saved views may be tiles of a dashboard; `dashboardViews` makes one. */
export interface DashboardViewList {
  /** The list definition's id. */
  id: string;
  /** What the list holds ("Orders"): it leads each tile's title. */
  label: string;
  /** Draws one tile; given `list` (this object), `name` and `show`. */
  component: Component;
}

export interface ViewTile {
  show: ViewTileShow;
  list: DashboardViewList;
  /** The saved view's name. */
  name: string;
}

/** Where a list's views menu adds a tile; `dashboardTarget` makes one. */
export interface DashboardTarget {
  /** The lists the dashboard takes tiles of. */
  listIds: readonly string[];
  /** Put the view on the dashboard a person opens by default; `newName` is used when they have none of their own. */
  add: (listId: string, name: string, options: { show: ViewTileShow; newName: string }) => Promise<void>;
}

/** Provide a `DashboardTarget` under this key and the saved views' menu offers "Add to dashboard". */
export const uiDashboardTargetKey: InjectionKey<DashboardTarget> = Symbol("ui-dashboard-target");

export const viewTileId = (show: ViewTileShow, listId: string, name: string): string => `view:${show}:${listId}/${name}`;

/** The tile a widget id stands for; undefined for any other id and for a list the app does not give. */
export function viewTile(id: string, lists: readonly DashboardViewList[]): ViewTile | undefined {
  const found = /^view:(?<show>count|rows):(?<rest>.+)$/su.exec(id)?.groups;
  if (found === undefined) return undefined;
  const { show, rest = "" } = found;
  const list = lists.find((candidate) => rest.startsWith(`${candidate.id}/`));
  return list === undefined ? undefined : { show: show === "count" ? "count" : "rows", list, name: rest.slice(list.id.length + 1) };
}

/**
 * The definition with a widget for each tile the layout names. They are `hidden` in the app's own layout, so "Reset"
 * takes a tile off the page and offers it again instead of losing it.
 */
export function withViewTiles(definition: DashboardDefinition, layout: DashboardLayout | undefined, lists: readonly DashboardViewList[]): DashboardDefinition {
  const tiles = (layout?.items ?? []).flatMap((item): DashboardWidget[] => {
    const tile = viewTile(item.id, lists);
    if (tile === undefined) return [];
    const title = `${tile.list.label}: ${tile.name}`;
    return tile.show === "count"
      ? [{ id: item.id, title, kind: "figure", sizes: ["s", "m"], size: "s", hidden: true }]
      : [{ id: item.id, title, kind: "block", sizes: ["m", "l", "full"], size: "m", hidden: true }];
  });
  return tiles.length === 0 ? definition : { ...definition, widgets: [...definition.widgets, ...tiles] };
}
