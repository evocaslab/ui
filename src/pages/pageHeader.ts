import { onScopeDispose, reactive, toValue, watchEffect, type MaybeRefOrGetter } from "vue";

import { readJson, writeJson } from "../lists/storage";
import type { KeyValueStorage } from "../lists/storage";

export interface PageCrumb {
  label: string;
  /** Where the crumb leads; the last crumb is the current page and is never a link. */
  to?: string;
}

export interface PageHelp {
  summary: string;
  href?: string;
  /** The docs link text; the configured `helpDocs` text when omitted. */
  label?: string;
}

/**
 * The page's one main action, drawn as the primary button. With `to` it is a link that emits `navigate` (like a crumb),
 * without it a button that emits `action`.
 */
export interface PageAction extends PageCrumb {
  /** A meaning such as `"add"` or an SVG path. */
  icon?: string;
}

/** The props the header and every page template share. */
export interface PageHeaderProps {
  title: string;
  subtitle?: string | undefined;
  crumbs?: readonly PageCrumb[] | undefined;
  /** The one main action, beside the title (under it on a phone); an empty page shows it in the empty state instead. */
  action?: PageAction | undefined;
  help?: PageHelp | undefined;
  /** Remembers that the user closed this page's help (versioned `localStorage` key `ui.pagehelp.v1.<helpKey>`). */
  helpKey?: string | undefined;
  /** Heading level for the title: `1` (default) for a full page, `2` for a detail pane shown beside a list. */
  headingLevel?: 1 | 2 | undefined;
}

/** What a template shows instead of its content. `gone` is for a detail page whose record does not exist; `forbidden` means access is denied. */
export type PageStatus = "loading" | "ready" | "empty" | "error" | "forbidden";
export type PageDetailStatus = PageStatus | "gone";

/** A click the page handles itself: the main button with no modifier key, not already handled. */
export function isPlainClick(event: MouseEvent): boolean {
  return !(event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
}

const PREFIX = "ui.pagehelp.v1.";

/** Was this page's help closed by the user? Anything unreadable counts as open. */
export function isHelpClosed(helpKey: string, storage?: KeyValueStorage): boolean {
  const value = readJson(PREFIX + helpKey, storage);
  return typeof value === "object" && value !== null && "closed" in value && value.closed === true;
}

export function rememberHelpClosed(helpKey: string, closed: boolean, storage?: KeyValueStorage): void {
  writeJson(PREFIX + helpKey, { closed }, storage);
}

/** One part of a title: empty, null and undefined parts are left out. */
export type PageTitlePart = string | null | undefined;

export interface PageTitleOptions {
  /** Appended after the title, e.g. the app name. */
  suffix?: string;
  separator?: string;
}

export interface PageTitleExtras extends PageTitleOptions {
  /** An attention count in front of the title, `(2) Inbox – App`; nothing when it is zero or less. */
  count?: MaybeRefOrGetter<number | undefined>;
  /** The page is still loading what its title names: `currentPageTitle().announce` stays empty, so `RouteAnnouncer` waits. */
  loading?: MaybeRefOrGetter<boolean>;
}

/** The browser tab title: `title – suffix`; an empty title leaves only the suffix. `title` may be a list of parts (most specific first). */
export function formatPageTitle(title: string | readonly PageTitlePart[], options: PageTitleOptions & { count?: number | undefined } = {}): string {
  const { suffix = "", separator = " – ", count } = options;
  const parts = typeof title === "string" ? [title] : title;
  const text = [...parts.map((part) => part?.trim() ?? ""), suffix].filter((part) => part !== "").join(separator);
  return count !== undefined && count > 0 ? `(${String(count)}) ${text}` : text;
}

interface PageTitleState {
  title: string;
  loading: boolean;
  owner: symbol | undefined;
}

const titleState = reactive<PageTitleState>({ title: "", loading: false, owner: undefined });

/**
 * The title of the page that last called `usePageTitle` and whether it is still loading, for a route announcer:
 * `announce` is the title, or "" while loading (`RouteAnnouncer` waits for a non-empty title).
 */
export function currentPageTitle(): { readonly title: string; readonly loading: boolean; readonly announce: string } {
  return {
    get title() {
      return titleState.title;
    },
    get loading() {
      return titleState.loading;
    },
    get announce() {
      return titleState.loading ? "" : titleState.title;
    },
  };
}

/**
 * Keep `document.title` in step with the page (a string, a list of parts, a ref or a getter); call it from `setup`.
 * The previous title returns on unmount, but only when this page still owns the title: a page that unmounts after the next one mounted leaves the next page's title alone. The last page to call it owns `currentPageTitle()` until it unmounts.
 */
export function usePageTitle(title: MaybeRefOrGetter<string | readonly PageTitlePart[]>, options: PageTitleExtras = {}): void {
  if (typeof document === "undefined") return;
  const previous = document.title;
  const owner = Symbol("page-title");
  watchEffect(() => {
    const formatted = formatPageTitle(toValue(title), { ...options, count: toValue(options.count) });
    document.title = formatted;
    titleState.title = formatted;
    titleState.loading = toValue(options.loading) ?? false;
    titleState.owner = owner;
  });
  onScopeDispose(() => {
    if (titleState.owner !== owner) return;
    document.title = previous;
    titleState.title = "";
    titleState.loading = false;
    titleState.owner = undefined;
  });
}

/** One section of a settings page; its content goes in the slot `section-<id>`. */
export interface PageSection {
  id: string;
  label: string;
  description?: string;
  /** An MDI path, drawn before the label in the list and on the heading; give one to every section of a page with four or more. */
  icon?: string;
}
