/** One menu entry. `to` is the route path (a query string in it is ignored for matching). */
export interface NavItem {
  id: string;
  label: string;
  to: string;
  /** Extra patterns that also make the entry active: a prefix (`/lists/*`) or segments with params (`/repos/:id/files`). */
  activeFor?: readonly string[];
  /** Match only `to` itself, not its subtree. */
  exact?: boolean;
  /** A count or short text; `badgeLabel` is what a screen reader hears instead (`3 unread`). */
  badge?: number | string;
  badgeLabel?: string;
  /** Needed permission; the app decides what it means through `can`. */
  permission?: string;
}

export interface NavGroup {
  id: string;
  label: string;
  items: readonly NavItem[];
}

/** Gives the definition its type; nothing else. */
export function defineNav<const T extends readonly NavGroup[]>(groups: T): T {
  return groups;
}

/** Only the entries `can` allows; a group left without entries is dropped. */
export function visibleNav(groups: readonly NavGroup[], can: (permission: string) => boolean = () => true): NavGroup[] {
  return groups
    .map((group) => ({ ...group, items: group.items.filter((item) => item.permission === undefined || can(item.permission)) }))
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
    for (const item of group.items) {
      const patterns = [{ pattern: item.to, exact: item.exact === true }, ...(item.activeFor ?? []).map((pattern) => ({ pattern, exact: false }))];
      for (const { pattern, exact } of patterns) {
        const length = matchLength(pattern, url, exact);
        if (length >= 0 && (best === undefined || length > best.length)) best = { id: item.id, length };
      }
    }
  }
  return best?.id;
}

/** The group holding the current entry, so it can be opened. */
export function activeNavGroupId(groups: readonly NavGroup[], url: string): string | undefined {
  const id = activeNavId(groups, url);
  return groups.find((group) => group.items.some((item) => item.id === id))?.id;
}
