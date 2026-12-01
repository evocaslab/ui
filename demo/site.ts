// Where the docs site points outside itself: the repository, a file in it, the changelog. One place, so a move of the
// repository changes one line.

export const REPO_URL = "https://github.com/evocaslab/ui";

/** A repository file on the default branch, for "View source" links (`demo/examples/X.vue`, `src/UiX.vue`). */
export function sourceUrl(path: string): string {
  return `${REPO_URL}/blob/main/${path}`;
}

/** The 1-based line of `slug: "<slug>"` in the registry's source, or undefined when it is not there. */
export function registryLine(source: string, slug: string): number | undefined {
  const index = source.split("\n").findIndex((line) => line.includes(`slug: ${JSON.stringify(slug)},`));
  return index === -1 ? undefined : index + 1;
}

/**
 * Guide pages beside the component pages, each at `#/<slug>`; their slugs never clash with a registry slug
 * (tests/demoSite.test.ts). Plain data here, not in the router, so the e2e specs can loop over them too.
 */
export const guides = [{ slug: "getting-started", title: "Getting started" }] as const;

/** Where the site remembers the reader's theme: `useTheme` in App.vue and the pre-paint `theme-init.js` read it. */
export const THEME_KEY = "ui-demo.theme.v1";

/** The release notes: what changed in each version. */
export const CHANGELOG_URL = sourceUrl("CHANGELOG.md");
