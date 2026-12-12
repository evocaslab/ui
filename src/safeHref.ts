const SAFE_SCHEME = /^(?:https?|mailto|tel):/iu;
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/iu;

/** The address when it is relative or uses http, https, mailto or tel; any other scheme (`javascript:`, `data:`) becomes `#`. */
export function safeHref(href: string): string {
  const trimmed = href.trim();
  return !HAS_SCHEME.test(trimmed) || SAFE_SCHEME.test(trimmed) ? href : "#";
}
