const SAFE_SCHEME = /^(?:https?|mailto|tel):/iu;
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/iu;

function normalizeForScheme(href: string): string {
  let result = "";
  for (const ch of href) {
    const code = ch.charCodeAt(0);
    if (code > 0x20 && code !== 0x7f) result += ch;
  }
  return result;
}

/** The address when it is relative or uses http, https, mailto or tel; any other scheme (`javascript:`, `data:`) becomes `#`. */
export function safeHref(href: string): string {
  const normalized = normalizeForScheme(href);
  return !HAS_SCHEME.test(normalized) || SAFE_SCHEME.test(normalized) ? href : "#";
}
