/**
 * A tab left open across a deploy still asks for the old files of a lazy page. They are gone, the import fails and the
 * click seems to do nothing. `reloadOnStaleRoute(router)` loads the page that was asked for from the server instead,
 * once, so the tab moves to the new build. How two apps adopt it: `docs/stale-page.md`.
 */

/**
 * Did a lazy page fail to load because its files are gone? A browser rejects the chunk's import with a `TypeError`
 * (each engine in its own words); Vite rejects a missing stylesheet of the chunk with a plain `Error`.
 */
export function isStaleChunkError(error: unknown): boolean {
  return (
    error instanceof Error &&
    /dynamically imported module|Importing a module script failed|Unable to preload CSS/.test(error.message)
  );
}

/** The part of a vue-router `Router` that `reloadOnStaleRoute` uses (typed by shape, as `BusyRouter` is). */
export interface StaleRouteRouter<To extends { fullPath: string }> {
  onError(handler: (error: unknown, to: To) => void): () => void;
  afterEach(hook: (to: To, from: To, failure?: unknown) => void): () => void;
  resolve(to: To): { href: string };
}

export interface ReloadStaleRouteOptions {
  /** `sessionStorage` key of the page last reloaded for; two apps on one origin use two keys. */
  storageKey?: string;
  /** Load `href` from the server. The default is `window.location.assign`, which suits web (not hash) history. */
  navigate?: (href: string) => void;
}

/** Marks `path` as reloaded for; false when it already is, or when storage cannot hold the mark (no loop guard). */
function markReload(key: string, path: string): boolean {
  try {
    if (sessionStorage.getItem(key) === path) return false;
    sessionStorage.setItem(key, path);
    return true;
  } catch {
    return false;
  }
}

function clearMark(key: string): void {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // Storage is blocked: then no mark was ever set.
  }
}

/**
 * On a lazy page whose files are gone, load the asked page from the server: once per page until a navigation succeeds,
 * and not while the browser is offline, where a reload would replace the running app with the browser's error page.
 * Returns a function that removes the hooks.
 */
export function reloadOnStaleRoute<To extends { fullPath: string }>(
  router: StaleRouteRouter<To>,
  options: ReloadStaleRouteOptions = {},
): () => void {
  const key = options.storageKey ?? "ui.reloadedFor";
  const navigate = options.navigate ?? ((href: string) => window.location.assign(href));
  const stopError = router.onError((error, to) => {
    if (!isStaleChunkError(error) || !navigator.onLine) return;
    if (markReload(key, to.fullPath)) navigate(router.resolve(to).href);
  });
  const stopAfter = router.afterEach((_to, _from, failure) => {
    if (!failure) clearMark(key);
  });
  return () => {
    stopError();
    stopAfter();
  };
}
