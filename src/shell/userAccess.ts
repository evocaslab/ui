/** What the access summary of `UiUserMenu` shows: the user's groups and the permission names behind them. */
export interface UserAccess {
  groups?: readonly string[] | undefined;
  permissions?: readonly string[] | undefined;
}

/** A link or action row inside a divided `UiUserMenu` group. */
export interface UserMenuLink {
  /** Stable key within the group; falls back to `label`. */
  id?: string | undefined;
  label: string;
  /** Destination URL; renders an `<a>` when given, otherwise a `<button>`. */
  href?: string | undefined;
  /** Open `href` in a new tab with `rel="noopener noreferrer"` and a screen-reader note. */
  external?: boolean | undefined;
  /** Called after closing the panel (for SPA navigation or custom actions). */
  onClick?: (() => void) | undefined;
}

/** A divided group of links shown in `UiUserMenu`. */
export interface UserMenuGroup {
  /** Stable key for the group; falls back to `label`. */
  id?: string | undefined;
  /** Optional visible heading and accessible name for the group. */
  label?: string | undefined;
  items: readonly UserMenuLink[];
}
