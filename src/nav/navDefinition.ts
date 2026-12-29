import type { TabBarItem } from "../UiTabBar.vue";

/** One menu entry. `to` is the route path (a query string in it is ignored for matching). Ids are unique in the whole menu. */
export interface NavItem {
  id: string;
  label: string;
  to: string;
  /** A short summary of the page: the link's tooltip (`title`) and, for assistive tech, its description. */
  description?: string;
  /**
   * An SVG path on a 24 by 24 grid (as `@mdi/js` exports them), which `UiNav` draws itself; or a key of the app's own,
   * which its `icon` slot draws. Every entry of a group has one (a child may): without it `UiNav` warns in development.
   */
  icon?: string;
  /** One level of children (links under an expandable parent). A child has no children of its own. */
  items?: readonly NavChild[];
  /** `count` (the number, default for a number) or `dot` (a small mark, default for a string). */
  badgeKind?: BadgeKind;
  /** `false`: this entry's badge is left out of every roll-up sum and the entry takes none from its children. */
  rollUp?: boolean;
  /** Extra patterns that also make the entry active: a prefix (`/lists/*`) or segments with params (`/repos/:id/files`). */
  activeFor?: readonly string[];
  /** Match only `to` itself, not its subtree. */
  exact?: boolean;
  /** Also a destination of the phone tab bar (`navTabs`; at most five). Ignored on a child. */
  tabbar?: boolean;
  /** A count or short text; `badgeLabel` is what a screen reader hears instead (`3 unread`). */
  badge?: number | string;
  badgeLabel?: string;
  /** Needed permission; the app decides what it means through `can`. */
  permission?: string;
}

export type BadgeKind = "count" | "dot";

/** A child entry: an item without children of its own (the menu stops at group, item, child). */
export type NavChild = Omit<NavItem, "items">;

export interface NavGroup {
  id: string;
  label: string;
  /** An SVG path or a key for the `group-icon` slot, as on an entry; in the rail it is the only mark of the group. */
  icon?: string;
  /** Tints the icons of the group and its entries, never their text. A second cue beside the label, not a meaning. */
  color?: NavColor;
  items: readonly NavItem[];
}

/** The icon colours of `nav.css` (`--ui-nav-color-<name>`), each at least 3:1 on the menu's backgrounds. */
export const NAV_COLORS = ["blue", "green", "amber", "red", "violet", "teal", "pink"] as const;
export type NavColor = (typeof NAV_COLORS)[number];

/** Whether an `icon` is an SVG path `UiNav` can draw: a move command and a number, which no icon key is. */
export function isIconPath(icon: string | undefined): icon is string {
  return icon !== undefined && /^[Mm]\s*-?\.?\d/.test(icon);
}

/** Gives the definition its type; nothing else. */
export function defineNav<const T extends readonly NavGroup[]>(groups: T): T {
  return groups;
}

/** Only the entries `can` allows (a parent that is refused takes its children with it); a group left without entries is dropped. */
export function visibleNav(groups: readonly NavGroup[], can: (permission: string) => boolean = () => true): NavGroup[] {
  const allowed = (entry: NavChild): boolean => entry.permission === undefined || can(entry.permission);
  return groups
    .map((group) => ({
      ...group,
      items: group.items
        .filter(allowed)
        .map((item): NavItem => {
          const { items, ...rest } = item;
          const children = items?.filter(allowed) ?? [];
          return children.length > 0 ? { ...rest, items: children } : rest;
        }),
    }))
    .filter((group) => group.items.length > 0);
}

function segments(path: string): string[] {
  return path.split("/").filter((part) => part !== "");
}

/** The path part of `/a/b?x=1#h`. */
export function pathOf(url: string): string {
  const end = url.search(/[?#]/);
  return end === -1 ? url : url.slice(0, end);
}

/**
 * How many segments of `pattern` match the start of `path`, or -1. A pattern is a path whose segments are literals,
 * `:param` (any one segment) or a final `*` (anything below, including nothing). Without `*` it still matches the whole
 * subtree, unless `exact`.
 */
function matchLength(pattern: string, path: string, exact: boolean): number {
  const want = segments(pathOf(pattern));
  const have = segments(pathOf(path));
  const wildcard = want.at(-1) === "*";
  const literal = wildcard ? want.slice(0, -1) : want;
  if (literal.length > have.length) return -1;
  for (const [index, part] of literal.entries()) {
    if (!part.startsWith(":") && part !== have[index]) return -1;
  }
  if (exact && !wildcard && literal.length !== have.length) return -1;
  // The root `/` would otherwise match every page: it is active only on itself.
  if (literal.length === 0 && have.length > 0 && !wildcard) return -1;
  return literal.length;
}

/** The id of the entry that is current for `url` (path, with or without query string), or `undefined`. The most specific match wins. */
export function activeNavId(groups: readonly NavGroup[], url: string): string | undefined {
  let best: { id: string; length: number } | undefined;
  for (const group of groups) {
    for (const item of group.items.flatMap((entry): NavChild[] => [entry, ...(entry.items ?? [])])) {
      const patterns = [{ pattern: item.to, exact: item.exact === true }, ...(item.activeFor ?? []).map((pattern) => ({ pattern, exact: false }))];
      for (const { pattern, exact } of patterns) {
        const length = matchLength(pattern, url, exact);
        if (length >= 0 && (best === undefined || length > best.length)) best = { id: item.id, length };
      }
    }
  }
  return best?.id;
}

/** The group holding the current entry (as an item or as a child), so it can be opened. */
export function activeNavGroupId(groups: readonly NavGroup[], url: string): string | undefined {
  const id = activeNavId(groups, url);
  return groups.find((group) => group.items.some((item) => item.id === id || item.items?.some((child) => child.id === id) === true))?.id;
}

/** The parent item of the current entry when it is a child, so the parent can be opened. */
export function activeNavParentId(groups: readonly NavGroup[], url: string): string | undefined {
  const id = activeNavId(groups, url);
  for (const group of groups) {
    const parent = group.items.find((item) => item.items?.some((child) => child.id === id) === true);
    if (parent !== undefined) return parent.id;
  }
  return undefined;
}

/** What a closed group, a parent with closed children or a rail group shows: a summed count, or a dot when only dots are hidden. */
export interface RolledBadge {
  kind: BadgeKind;
  /** The full sum (0 for a dot); show `capBadge(count)`, name the full number. */
  count: number;
}

export interface RolledBadges {
  /** By group id: present when the group is closed (or in the rail) and something inside carries a badge. */
  groups: Record<string, RolledBadge>;
  /** By item id: present for an item with children that are closed (or in the rail), the item's own badge included. */
  items: Record<string, RolledBadge>;
}

/** The cap of a visible count: `99+`; the accessible name keeps the full number. */
export function capBadge(count: number): string {
  return count > 99 ? "99+" : String(count);
}

/** `count` for a number, `dot` for text, unless the entry says otherwise. */
export function badgeKindOf(entry: NavChild): BadgeKind {
  return entry.badgeKind ?? (typeof entry.badge === "number" ? "count" : "dot");
}

/** What an entry adds to a sum: a number for a count badge, a dot for a mark (text, or `badgeKind: "dot"`), nothing if opted out or empty. */
function contribution(entry: NavChild): { count: number; dot: boolean } {
  if (entry.rollUp === false || entry.badge === undefined || entry.badge === "") return { count: 0, dot: false };
  if (typeof entry.badge === "number") {
    if (entry.badge <= 0) return { count: 0, dot: false };
    return badgeKindOf(entry) === "count" ? { count: entry.badge, dot: false } : { count: 0, dot: true };
  }
  return { count: 0, dot: true };
}

function rolled(parts: readonly { count: number; dot: boolean }[]): RolledBadge | undefined {
  const count = parts.reduce((sum, part) => sum + part.count, 0);
  if (count > 0) return { kind: "count", count };
  return parts.some((part) => part.dot) ? { kind: "dot", count: 0 } : undefined;
}

/**
 * The roll-up rule without a DOM. `opened(id)` says whether a group or an item with children is open; a closed group
 * shows the sum of every badge inside it (items and children), a closed parent the sum of its own badge and its
 * children's. With `rail` every group and every parent counts as closed (the rail shows no children). Entries with
 * `rollUp: false` add nothing, and a parent with `rollUp: false` takes nothing from its children. Pass the result of
 * `visibleNav`, so a child the user may not see adds nothing.
 */
export function rollUpBadges(groups: readonly NavGroup[], opened: (id: string) => boolean, rail = false): RolledBadges {
  const result: RolledBadges = { groups: {}, items: {} };
  for (const group of groups) {
    const parts: { count: number; dot: boolean }[] = [];
    for (const item of group.items) {
      const own = contribution(item);
      const children = item.rollUp === false ? [] : (item.items ?? []).map(contribution);
      parts.push(own, ...children);
      if (children.length > 0 && (rail || !opened(item.id))) {
        const sum = rolled([own, ...children]);
        if (sum !== undefined) result.items[item.id] = sum;
      }
    }
    const total = rolled(parts);
    if (total !== undefined && (rail || !opened(group.id))) result.groups[group.id] = total;
  }
  return result;
}

/** The most destinations a phone tab bar holds. */
export const MAX_TABS = 5;

/**
 * The tab bar's items from the menu definition: the entries with `tabbar: true`, in menu order, each as a
 * `TabBarItem` (icon keys stay on the definition: draw the icon in the `tab-icon` slot of `UiAppShell`). Pass the
 * result of `visibleNav`. More than five is a dev warning; the first five stay and the rest are only in the drawer.
 */
export function navTabs(groups: readonly NavGroup[]): TabBarItem[] {
  const tabs = groups.flatMap((group) => group.items).filter((item) => item.tabbar === true);
  if (tabs.length > MAX_TABS && import.meta.env.DEV) {
    console.warn(`[ui] ${tabs.length} menu entries have tabbar: true; the tab bar shows the first ${MAX_TABS}`);
  }
  return tabs.slice(0, MAX_TABS).map((item) => ({
    id: item.id,
    label: item.label,
    to: item.to,
    ...(item.badge === undefined ? {} : { badge: item.badge }),
    ...(item.badgeLabel === undefined ? {} : { badgeLabel: item.badgeLabel }),
  }));
}
