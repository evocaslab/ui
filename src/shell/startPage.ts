/** The "start page" contract: which page an app opens after login when the user did not ask for one. */

export interface StartPageChoice {
  id: string;
  label: string;
  /** Path of an inline SVG icon (24x24 viewBox), decorative. */
  icon?: string;
  /** A page this user's role cannot open: shown, not selectable, and never applied. */
  disabled?: boolean;
}

export interface StartPageRoute {
  path: string;
  query?: Record<string, unknown>;
  hash?: string;
}

export interface StartPageOptions {
  /** The value stored for this user on the server; `null` or `undefined` when never set. */
  saved: string | null | undefined;
  choices: readonly Pick<StartPageChoice, "id" | "disabled">[];
  /** The app's own default choice, used when `saved` is empty, unknown or no longer allowed. */
  fallback: string;
  /** The app root, the only path the saved value applies to. */
  root?: string;
}

/** A stored start page: a choice id and the allow-listed query keys the user saved with it (a calendar's filters). */
export interface StartPageValue {
  id: string;
  query: Record<string, string>;
}

/**
 * The stored string for a page: the choice `id`, then `?key=value` pairs for the `allowedKeys` that the page has
 * (sorted, so equal filters give an equal string). Other keys and non-scalar values are dropped; it is never a URL.
 */
export function encodeStartPage(id: string, query: Record<string, unknown> | undefined, allowedKeys: readonly string[] = []): string {
  const params = new URLSearchParams();
  for (const key of [...allowedKeys].sort()) {
    const value = query?.[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") params.set(key, String(value));
  }
  const text = params.toString();
  return text === "" ? id : `${id}?${text}`;
}

/** Reads a stored string back: the id and only the `allowedKeys` of its query (the rest is ignored, never applied). */
export function decodeStartPage(saved: string | null | undefined, allowedKeys: readonly string[] = []): StartPageValue | null {
  if (saved === null || saved === undefined || saved === "") return null;
  const cut = saved.indexOf("?");
  const id = cut === -1 ? saved : saved.slice(0, cut);
  if (id === "") return null;
  const query: Record<string, string> = {};
  if (cut !== -1) {
    for (const [key, value] of new URLSearchParams(saved.slice(cut + 1))) {
      if (allowedKeys.includes(key)) query[key] = value;
    }
  }
  return { id, query };
}

/** The choice that is allowed right now: `saved` (its id) when it is a known, enabled choice, else `fallback`. */
export function effectiveStartPage(options: StartPageOptions): string {
  const savedId = decodeStartPage(options.saved)?.id;
  const match = options.choices.find((choice) => choice.id === savedId);
  return match !== undefined && match.disabled !== true ? match.id : options.fallback;
}

/**
 * What to do for a navigation: the choice id to redirect to, or `null` to leave the navigation alone. The saved value
 * applies only when the user opens the app root with nothing else asked for: a deep link, a return-to URL after login
 * (any query key or hash) and a refresh on a page (its path is not the root) always win.
 */
export function startPageTarget(to: StartPageRoute, options: StartPageOptions): string | null {
  const root = options.root ?? "/";
  if (to.path !== root) return null;
  if (to.hash !== undefined && to.hash !== "") return null;
  if (to.query !== undefined && Object.keys(to.query).length > 0) return null;
  return effectiveStartPage(options);
}
