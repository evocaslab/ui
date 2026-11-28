// Matching and neighbours for the demo's page list (home page grid and drawer filter share it).
import type { DemoPage } from "./registry";

/** Pages whose title, slug, summary or export names contain every word of the query (case-insensitive). */
export function filterPages(pages: readonly DemoPage[], query: string): DemoPage[] {
  const words = query.toLowerCase().split(/\s+/u).filter((word) => word !== "");
  if (words.length === 0) return [...pages];
  return pages.filter((page) => {
    const haystack = [page.title, page.slug, page.summary, ...page.exports].join(" ").toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

/** The page before and after `slug` in registry order (undefined at the ends or for an unknown slug). */
export function neighbours(
  pages: readonly DemoPage[],
  slug: string,
): { previous: DemoPage | undefined; next: DemoPage | undefined } {
  const index = pages.findIndex((page) => page.slug === slug);
  if (index === -1) return { previous: undefined, next: undefined };
  return { previous: pages[index - 1], next: pages[index + 1] };
}
