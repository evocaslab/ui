// What a dashboard a person can change keeps: the saved dashboards (the saved views' store and rules, lists/savedEntries)
// and the draft being edited. UiDashboard draws it.
import { computed, ref, shallowRef, type ComputedRef, type Ref } from "vue";

import { browserEntriesStore, plain, useSavedEntries, type SavedEntries, type SavedEntriesStore, type SavedEntry, type SyncSavedEntriesStore } from "../lists/savedEntries";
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

const KEYS = { entries: "ui.dashboard.v1.", default: "ui.dashboard.default.v1." };

/** A dashboard a person saved: a name, and ids and sizes only. */
export interface SavedDashboard extends SavedEntry {
  layout: DashboardLayout;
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
  /** What to draw: the draft while editing, else the open saved layout; undefined is the app's own. */
  layout: ComputedRef<DashboardLayout | undefined>;
  editing: ComputedRef<boolean>;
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
  move: (id: string, step: -1 | 1) => void;
  resize: (id: string, size: WidgetSize) => void;
  hide: (id: string) => void;
  show: (id: string) => void;
  /** The last failure of an async store's read or write, or null. */
  error: Ref<unknown>;
}

/** The dashboards of one page (`definition.id`), remembered in this browser or in the given store. */
export function useDashboard(definition: DashboardDefinition, options: { store?: DashboardStore } = {}): Dashboard {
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

  return {
    definition,
    layout: computed(() => draft.value ?? stored.value),
    editing: computed(() => draft.value !== undefined),
    editable: computed(() => entries.ready.value && !newer.value),
    newer,
    hidden: computed(() => hiddenWidgets(definition, draft.value, stored.value)),
    saved: entries.entries,
    active,
    error: entries.error,
    open(name) {
      draft.value = undefined;
      chosen.value = name;
    },
    edit() {
      if (entries.ready.value && !newer.value) draft.value = draftLayout(definition, stored.value === undefined ? undefined : plain(stored.value));
    },
    cancel() {
      draft.value = undefined;
    },
    save(newName) {
      const layout = draft.value;
      if (layout === undefined) return;
      const name = targetName(entries, active.value, newName);
      // Fields this version does not know are kept with the entry.
      const old = entries.find(name);
      entries.put({ ...(old === undefined ? {} : plain(old)), name, layout });
      chosen.value = name;
      draft.value = undefined;
    },
    ...draftChanges(definition, draft),
  };
}

/** The changes of the draft; without one (not editing) they do nothing. */
function draftChanges(definition: DashboardDefinition, draft: Ref<DashboardLayout | undefined>): Pick<Dashboard, "hide" | "move" | "reset" | "resize" | "show"> {
  const change = (next: (current: DashboardLayout) => DashboardLayout): void => {
    if (draft.value !== undefined) draft.value = next(draft.value);
  };
  return {
    reset: () => {
      change((current) => defaultLayout(definition, current));
    },
    move: (id, step) => {
      change((current) => moveWidget(definition, current, { id, step }));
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
