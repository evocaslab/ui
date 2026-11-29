import type { SavedViews } from "../lists/savedViews";

/** Where a view pin points: a list and the name of one of its saved views. */
export interface ViewPin {
  list: string;
  name: string;
}

const PREFIX = "view:";

/**
 * The pin location of a saved view, `view:<list id>/<view name>` (both parts URI-encoded, so a "/" in a name stays
 * apart from the separator). The pin keeps only the name: an edit of the view reaches every pin of it.
 */
export function viewPinLocation(list: string, name: string): string {
  return `${PREFIX}${encodeURIComponent(list)}/${encodeURIComponent(name)}`;
}

/** The list and view a view pin points at, or null for a location pin or a malformed one. */
export function parseViewPin(location: string): ViewPin | null {
  if (!location.startsWith(PREFIX)) return null;
  const rest = location.slice(PREFIX.length);
  const slash = rest.indexOf("/");
  if (slash <= 0 || slash === rest.length - 1) return null;
  try {
    return { list: decodeURIComponent(rest.slice(0, slash)), name: decodeURIComponent(rest.slice(slash + 1)) };
  } catch {
    return null;
  }
}

/**
 * Whether a view pin can still open against the saved views of its list (`views` of the list `list`): `gone` once the
 * view was removed, else `ok`. A location pin, or a pin of another list, is not this list's to judge: undefined.
 */
export function viewPinAccess(location: string, list: string, views: SavedViews): "ok" | "gone" | undefined {
  const pin = parseViewPin(location);
  if (pin?.list !== list) return undefined;
  return views.kind(pin.name) === undefined ? "gone" : "ok";
}

/**
 * Open a view pin on its list: applies the saved view and returns true, or returns false (and changes nothing) for a
 * location pin, a pin of another list, or a view that was removed.
 */
export function applyViewPin(location: string, list: { definition: { id: string }; views: SavedViews; applyView: (name: string) => void }): boolean {
  const pin = parseViewPin(location);
  if (pin?.list !== list.definition.id || list.views.kind(pin.name) === undefined) return false;
  list.applyView(pin.name);
  return true;
}
