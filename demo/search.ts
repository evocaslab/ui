// Matching and neighbours for the demo's page list (home page grid and drawer filter share it).
import { pageComponents } from "./catalog";
import type { DemoPage } from "./registry";

function words(query: string): string[] {
  return query.toLowerCase().split(/\s+/u).filter((word) => word !== "");
}

function matches(haystack: readonly string[], query: readonly string[]): boolean {
  const text = haystack.join(" ").toLowerCase();
  return query.every((word) => text.includes(word));
}

const camel = (name: string): string => name.replaceAll(/-([a-z])/gu, (_match, char: string) => char.toUpperCase());

/**
 * The catalog's prop and event names of a page's components, kebab-case as the page shows them and camelCase as the
 * code writes them, so both "heading-level" and "headingLevel" find UiCollapsible.
 */
function apiNames(page: DemoPage): string[] {
  return pageComponents(page).flatMap((doc) => [
    ...doc.props.flatMap((prop) => [prop.name, camel(prop.name)]),
    ...doc.events,
  ]);
}

/** Pages whose title, slug, summary, export, prop or event names contain every word of the query (case-insensitive). */
export function filterPages(pages: readonly DemoPage[], query: string): DemoPage[] {
  const wanted = words(query);
  if (wanted.length === 0) return [...pages];
  return pages.filter((page) => matches([page.title, page.slug, page.summary, ...page.exports, ...apiNames(page)], wanted));
}

/** Guide pages whose title, slug or summary contain every word of the query; none for an empty query. */
export function filterGuides<T extends { slug: string; title: string; summary: string }>(
  guides: readonly T[],
  query: string,
): T[] {
  const wanted = words(query);
  if (wanted.length === 0) return [];
  return guides.filter((guide) => matches([guide.title, guide.slug, guide.summary], wanted));
}

/** The pages split by `group`, in the order the groups first appear (empty groups are left out). */
export function groupPages(pages: readonly DemoPage[]): { group: string; pages: DemoPage[] }[] {
  const result: { group: string; pages: DemoPage[] }[] = [];
  for (const page of pages) {
    const found = result.find((entry) => entry.group === page.group);
    if (found) found.pages.push(page);
    else result.push({ group: page.group, pages: [page] });
  }
  return result;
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
