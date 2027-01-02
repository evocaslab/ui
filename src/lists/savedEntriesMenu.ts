// What SavedEntriesMenu draws: the saved views of a list and the saved dashboards of a page share it.

/** One row of the menu. */
export interface MenuEntry {
  name: string;
  /** What the row says, when not the name. */
  title?: string;
  /** Another user's shared entry: listed under their name, with no remove button. */
  owner?: string | undefined;
  current: boolean;
  /** Whether it is the default; undefined draws no default button. */
  isDefault?: boolean | undefined;
  /** An entry of the app: it cannot be removed. */
  fixed?: boolean;
  /** A saved filter: the row's name for a screen reader; draws the filter icon. */
  filterLabel?: string | undefined;
  /** A line under the name. */
  note?: string;
}

/** The menu's strings; `{n}` is an entry's name, `{owner}` a person's. */
export interface MenuText {
  button: string;
  /** Names the list of the user's own entries. */
  list: string;
  sharedBy: string;
  confirmRemove: string;
  confirm: string;
  cancel: string;
  isDefault: string;
  setDefault: string;
  remove: string;
  /** Shown without entries. */
  none?: string;
  nameLabel: string;
  saveOpen: string;
  submit: string;
}
