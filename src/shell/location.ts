/**
 * A stored location: what an app keeps per user to open a page again (the start page, a pin). It is a page id plus
 * the allow-listed query keys of that page, sorted: `orders?view=board`. Never a URL, never a raw query.
 */

/** A decoded stored location: the page id and only the allow-listed query keys it was saved with. */
export interface StoredLocation {
  id: string;
  query: Record<string, string>;
}

/**
 * The stored string for a page: the `id`, then `?key=value` pairs for the `allowedKeys` that the page has (sorted, so
 * equal state gives an equal string). Other keys and non-scalar values are dropped.
 */
export function encodeLocation(id: string, query: Record<string, unknown> | undefined, allowedKeys: readonly string[] = []): string {
  const params = new URLSearchParams();
  for (const key of [...allowedKeys].sort()) {
    const value = query?.[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") params.set(key, String(value));
  }
  const text = params.toString();
  return text === "" ? id : `${id}?${text}`;
}

/** Reads a stored string back: the id and only the `allowedKeys` of its query (the rest is ignored, never applied). */
export function decodeLocation(saved: string | null | undefined, allowedKeys: readonly string[] = []): StoredLocation | null {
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
