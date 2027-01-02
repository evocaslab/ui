// What a dashboard a person can change keeps: the saved dashboards (the saved views' store and rules, lists/savedEntries)
// and the draft being edited. UiDashboard draws it.
import { computed, ref, shallowRef, type ComputedRef, type Ref } from "vue";

import { browserEntriesStore, plain, useSavedEntries, type DefaultChange, type SavedEntries, type SavedEntriesStore, type SavedEntry, type SyncSavedEntriesStore } from "../lists/savedEntries";
import type { KeyValueStorage } from "../lists/storage";

import {
  defaultLayout,
  draftLayout,
  hideWidget,
  isLayout,
  moveWidget,
  resizeWidget,
  resolveLayout,
  showWidget,
  type DashboardDefinition,
  type DashboardLayout,
  type DashboardWidget,
  type WidgetSize,
} from "./layout";
import type { DashboardControls } from "./period";
import { viewTile, viewTileId, withViewTiles, type DashboardViewList, type ViewTile, type ViewTileShow } from "./viewTiles";

const KEYS = { entries: "ui.dashboard.v1.", default: "ui.dashboard.default.v1." };

/** A dashboard a person saved: a name, ids and sizes, and the period and comparison when the dashboard has them. */
export interface SavedDashboard extends SavedEntry {
  layout: DashboardLayout;
  controls?: Partial<DashboardControls>;
}

/** Where saved dashboards live: `browserDashboardStore`, or the app's server (as a `SavedViewsStore`). */
export type DashboardStore = SavedEntriesStore<SavedDashboard>;

// A name is all an entry needs to be kept: what this version cannot read must survive the next write.
const isEntry = (value: unknown): value is SavedDashboard => typeof value === "object" && value !== null && "name" in value && typeof value.name === "string";

/** The default store: this browser's localStorage (or the given storage), never throwing. */
export function browserDashboardStore(storage?: KeyValueStorage): SyncSavedEntriesStore<SavedDashboard> {
  return browserEntriesStore(KEYS, isEntry, storage);
}

export interface Dashboard {
  definition: DashboardDefinition;
  /** The definition with the tiles of saved views that are on the page: what `UiDashboard` draws. */
  current: ComputedRef<DashboardDefinition>;
  /** The saved view a widget id stands for, or undefined. */
  tile: (id: string) => ViewTile | undefined;
  /**
   * Put a saved view on the open dashboard (on a new one of `newName` when none of this user's is open) and store it,
   * without edit mode. A view has one tile: adding it the other way replaces it. Does nothing before the store has read;
   * throws for a dashboard saved by a newer version and for a list that is not in `views`.
   */
  addView: (view: { listId: string; name: string; show: ViewTileShow; newName: string }) => void;
  /** What to draw: the draft while editing, else the open saved layout; undefined is the app's own. */
  layout: ComputedRef<DashboardLayout | undefined>;
  editing: ComputedRef<boolean>;
  /** False until an async store has read. */
  ready: Ref<boolean>;
  /** The period and comparison on screen, which the next save keeps; set by `UiDashboard`. */
  controls: Ref<DashboardControls | undefined>;
  /** What the open saved dashboard keeps of them, as read from the store. */
  storedControls: ComputedRef<unknown>;
  /** False until an async store has read, and for a dashboard saved by a newer version. */
  editable: ComputedRef<boolean>;
  newer: ComputedRef<boolean>;
  /** The widgets that are not shown, while editing; `isNew`: the saved layout has never seen it. */
  hidden: ComputedRef<{ widget: DashboardWidget; isNew: boolean }[]>;
  saved: Ref<SavedDashboard[]>;
  /** The open saved dashboard's name; null is the app's own. */
  active: ComputedRef<string | null>;
  /** Open a saved dashboard, or the app's own (null). Leaves edit mode without saving. */
  open: (name: string | null) => void;
  edit: () => void;
  cancel: () => void;
  /** The draft becomes the app's layout; nothing is stored until `save`. */
  reset: () => void;
  /** Store the draft in the open dashboard, or under `newName` when none of this user's is open, and leave edit mode. */
  save: (newName: string) => void;
  /**
   * Store what is shown under `name` (an own one of that name is replaced), open it and leave edit mode. Throws for
   * another user's name and for a dashboard saved by a newer version.
   */
  saveAs: (name: string) => void;
  /** Name of the dashboard that opens by itself, or null. */
  defaultName: Ref<string | null>;
  setDefault: (name: string) => void;
  /** Remove an own dashboard; returns where the default moved when it was the default one. */
  remove: (name: string) => DefaultChange | null;
  /** True for another user's shared dashboard. */
  readOnly: (name: string) => boolean;
  move: (id: string, step: -1 | 1) => void;
  resize: (id: string, size: WidgetSize) => void;
  hide: (id: string) => void;
  show: (id: string) => void;
  /** The last failure of an async store's read or write, or null. */
  error: Ref<unknown>;
}

/**
 * The dashboards of one page (`definition.id`), remembered in this browser or in the given store. With `views`
 * (`dashboardViews`) a saved view of those lists can be a tile.
 */
export function useDashboard(definition: DashboardDefinition, options: { store?: DashboardStore; views?: readonly DashboardViewList[] } = {}): Dashboard {
  const views = options.views ?? [];
  const entries = useSavedEntries(definition.id, options.store ?? browserDashboardStore(), {
    accepts: isEntry,
    canBeDefault: () => true,
    noun: "dashboard",
  });
  // Undefined: nothing was chosen, so the default one is open.
  const chosen = ref<string | null | undefined>(undefined);
  const active = computed(() => (chosen.value === undefined ? entries.defaultName.value : chosen.value));
  const entry = computed(() => (active.value === null ? undefined : entries.find(active.value)));
  const newer = computed(() => entry.value !== undefined && !isLayout(entry.value.layout));
  const stored = computed(() => (entry.value !== undefined && isLayout(entry.value.layout) ? entry.value.layout : undefined));
  const draft = shallowRef<DashboardLayout>();
  const controls = shallowRef<DashboardControls>();
  const withTiles = (layout: DashboardLayout | undefined): DashboardDefinition => withViewTiles(definition, layout, views);
  const current = computed(() => withTiles(draft.value ?? stored.value));

  return {
    definition,
    current,
    tile: (id) => viewTile(id, views),
    addView: adding(entries, { chosen, active, draft, stored, newer, controls }, { views, withTiles }),
    layout: computed(() => draft.value ?? stored.value),
    editing: computed(() => draft.value !== undefined),
    ready: entries.ready,
    controls,
    storedControls: computed(() => entry.value?.controls),
    editable: computed(() => entries.ready.value && !newer.value),
    newer,
    hidden: computed(() => hiddenWidgets(current.value, draft.value, stored.value)),
    saved: entries.entries,
    active,
    error: entries.error,
    open(name) {
      draft.value = undefined;
      chosen.value = name;
    },
    edit() {
      if (entries.ready.value && !newer.value) draft.value = draftLayout(withTiles(stored.value), stored.value === undefined ? undefined : plain(stored.value));
    },
    cancel() {
      draft.value = undefined;
    },
    ...storing(withTiles, entries, { chosen, active, draft, stored, newer, controls }),
    ...draftChanges(withTiles, draft),
    ...savedChanges(entries, { chosen, active }),
  };
}

/** What is open and what is being edited. */
interface OpenState {
  chosen: Ref<string | null | undefined>;
  active: ComputedRef<string | null>;
  draft: Ref<DashboardLayout | undefined>;
  stored: ComputedRef<DashboardLayout | undefined>;
  newer: ComputedRef<boolean>;
  controls: Ref<DashboardControls | undefined>;
}

/** The two saves: both store a layout under a name, open it and leave edit mode. */
function storing(withTiles: (layout: DashboardLayout | undefined) => DashboardDefinition, entries: SavedEntries<SavedDashboard>, state: OpenState): Pick<Dashboard, "save" | "saveAs"> {
  const { active, draft, stored, newer } = state;
  const keep = keeping(entries, state);
  return {
    save(newName) {
      if (draft.value !== undefined) keep(targetName(entries, active.value, newName), draft.value);
    },
    saveAs(name) {
      const trimmed = name.trim();
      if (trimmed === "" || !entries.ready.value || newer.value) return;
      // What is shown: the draft, else the open layout, else the app's own.
      keep(trimmed, draft.value ?? draftLayout(withTiles(stored.value), stored.value === undefined ? undefined : plain(stored.value)));
    },
  };
}

/** Store a layout under a name, open it and leave edit mode. */
function keeping(entries: SavedEntries<SavedDashboard>, state: OpenState): (name: string, layout: DashboardLayout) => void {
  /** Throws over another user's entry (`put` does) or one of a newer version. */
  return (name, layout) => {
    const old = entries.find(name);
    if (old !== undefined && !entries.readOnly(name) && !isLayout(old.layout)) throw new Error(`"${name}" was saved by a newer version`);
    // Fields this version does not know are kept with the entry, and inside `controls`.
    const before = old === undefined ? undefined : plain(old);
    const now = state.controls.value;
    entries.put({ ...before, name, layout, ...(now === undefined ? {} : { controls: { ...before?.controls, ...now } }) });
    state.chosen.value = name;
    state.draft.value = undefined;
  };
}

/** `addView`: the tile goes to the end of the open layout (or stays where it is), and the dashboard opens by default. */
function adding(
  entries: SavedEntries<SavedDashboard>,
  state: OpenState,
  tiles: { views: readonly DashboardViewList[]; withTiles: (layout: DashboardLayout | undefined) => DashboardDefinition },
): Dashboard["addView"] {
  const keep = keeping(entries, state);
  return ({ listId, name, show, newName }) => {
    if (!entries.ready.value) return;
    if (!tiles.views.some((list) => list.id === listId)) throw new Error(`the dashboard takes no views of "${listId}"`);
    if (state.newer.value) throw new Error("the dashboard was saved by a newer version");
    const stored = state.stored.value;
    const draft = draftLayout(tiles.withTiles(stored), stored === undefined ? undefined : plain(stored));
    const id = viewTileId(show, listId, name);
    const other = viewTileId(show === "count" ? "rows" : "count", listId, name);
    const items = draft.items.filter((item) => item.id !== other);
    const found = items.find((item) => item.id === id);
    // A hidden tile comes back after the others; one that is shown keeps its place.
    let next: DashboardLayout = { v: 1, items: found === undefined ? [...items, { id, size: show === "count" ? "s" : "m" }] : items };
    if (found?.hidden === true) next = showWidget(next, id);
    const target = targetName(entries, state.active.value, newName);
    keep(target, next);
    entries.setDefault(target);
  };
}

/** What the menu of saved dashboards changes. */
function savedChanges(
  entries: SavedEntries<SavedDashboard>,
  open: { chosen: Ref<string | null | undefined>; active: ComputedRef<string | null> },
): Pick<Dashboard, "defaultName" | "readOnly" | "remove" | "setDefault"> {
  return {
    defaultName: entries.defaultName,
    readOnly: entries.readOnly,
    setDefault(name) {
      // The open dashboard stays open when another becomes the default.
      open.chosen.value = open.active.value;
      entries.setDefault(name);
    },
    remove(name) {
      if (entries.remove(name) === null) return null;
      if (open.chosen.value === name) open.chosen.value = undefined;
      const change = entries.defaultChange.value;
      entries.dismissDefaultChange();
      return change;
    },
  };
}

/** The changes of the draft; without one (not editing) they do nothing. */
function draftChanges(withTiles: (layout: DashboardLayout | undefined) => DashboardDefinition, draft: Ref<DashboardLayout | undefined>): Pick<Dashboard, "hide" | "move" | "reset" | "resize" | "show"> {
  const change = (next: (current: DashboardLayout) => DashboardLayout): void => {
    if (draft.value !== undefined) draft.value = next(draft.value);
  };
  return {
    reset: () => {
      change((current) => defaultLayout(withTiles(current), current));
    },
    move: (id, step) => {
      change((current) => moveWidget(withTiles(current), current, { id, step }));
    },
    resize: (id, size) => {
      change((current) => resizeWidget(current, id, size));
    },
    hide: (id) => {
      change((current) => hideWidget(current, id));
    },
    show: (id) => {
      change((current) => showWidget(current, id));
    },
  };
}

/** The widgets the draft does not show; a new one is one the saved layout has never named. */
function hiddenWidgets(definition: DashboardDefinition, draft: DashboardLayout | undefined, stored: DashboardLayout | undefined): Dashboard["hidden"]["value"] {
  if (draft === undefined) return [];
  const shown = new Set(resolveLayout(definition, draft).placed.map((placed) => placed.widget.id));
  const seen = stored === undefined ? undefined : new Set(stored.items.map((item) => item.id));
  return definition.widgets.filter((w) => !shown.has(w.id)).map((widget) => ({ widget, isNew: seen !== undefined && widget.hidden !== true && !seen.has(widget.id) }));
}

/** The open dashboard when it is the user's own, else a free one of `newName` (another user's is never written over). */
function targetName(entries: SavedEntries<SavedDashboard>, active: string | null, newName: string): string {
  if (active !== null && !entries.readOnly(active)) return active;
  let name = newName;
  for (let count = 2; entries.find(name) !== undefined; count += 1) name = `${newName} ${String(count)}`;
  return name;
}
