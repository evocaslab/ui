/** A piece of cell text: `match` is true for the part the search term found. */
export interface HighlightPart {
  text: string;
  match: boolean;
}

/**
 * Split `text` around every case-insensitive occurrence of `term` (trimmed; an empty term matches nothing), so a cell
 * can wrap the matches in `<mark>`. Plain string search, never a regular expression, so the term needs no escaping.
 */
export function highlightParts(text: string, term: string): HighlightPart[] {
  const needle = term.trim().toLowerCase();
  if (needle === "" || text === "") return [{ text, match: false }];
  const haystack = text.toLowerCase();
  if (haystack.length !== text.length) return [{ text, match: false }]; // case mapping changed the length: offsets would drift
  const parts: HighlightPart[] = [];
  let from = 0;
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, from)) {
    if (at > from) parts.push({ text: text.slice(from, at), match: false });
    parts.push({ text: text.slice(at, at + needle.length), match: true });
    from = at + needle.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from), match: false });
  return parts;
}
