// Where the docs site points outside itself: the repository, a file in it, the changelog. One place, so a move of the
// repository changes one line.

export const REPO_URL = "https://github.com/evocaslab/ui";

/** The root of the evocaslab docs, linked from the home page (the site's other projects live there). */
export const DOCS_ROOT_URL = "https://docs.evocaslab.com/";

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
export const guides = [
  {
    slug: "getting-started",
    title: "Getting started",
    summary: "Install the package, add the focus ring CSS, use a first component, set up AI agents and upgrade.",
  },
  {
    slug: "brand-kits",
    title: "Use your brand",
    summary: "Connect a Brandforge kit or Vuetify theme in one import, and pick the right layer on the customizing ladder.",
  },
  {
    slug: "changelog",
    title: "Changelog",
    summary: "What changed in each version, with a link per version and the migration line of a breaking change.",
  },
] as const;

/**
 * What the kit gives an app, for the docs home: a short line per area and links into its pages. Every link slug is a
 * registry page or a guide (tests/demoSite.test.ts).
 */
export const features = [
  {
    title: "Lists and tables",
    summary: "One list engine with a toolbar, paging, saved views, export, grouped editing and a data table, for client or server rows.",
    links: [
      { slug: "list-engine", label: "List engine" },
      { slug: "list-table", label: "Table" },
      { slug: "paging", label: "Paging" },
    ],
  },
  {
    title: "Forms",
    summary: "Text, select, quantity, date, colour and file fields, password and second-factor pieces, and unsaved-change guards.",
    links: [
      { slug: "form-fields", label: "Form fields" },
      { slug: "form-guard", label: "Form guard" },
      { slug: "second-factor", label: "Second factor" },
    ],
  },
  {
    title: "App shell and navigation",
    summary: "The app frame, navigation, tabs, page headers, the user menu, a command palette and error pages.",
    links: [
      { slug: "app-shell", label: "App shell" },
      { slug: "nav", label: "Navigation" },
      { slug: "command-palette", label: "Command palette" },
    ],
  },
  {
    title: "Dialogs and feedback",
    summary: "Confirm, form and scrolling dialogs on one modal stack, toasts, banners, tooltips and help hints.",
    links: [
      { slug: "dialogs", label: "Dialogs" },
      { slug: "toasts", label: "Toasts" },
      { slug: "help-hint", label: "Help hint" },
    ],
  },
  {
    title: "Charts and dashboards",
    summary: "A small accessible chart with a data table, a zoomable frame and the parts of a dashboard.",
    links: [
      { slug: "chart", label: "Chart" },
      { slug: "chart-frame", label: "Chart frame" },
      { slug: "dashboard-parts", label: "Dashboard parts" },
    ],
  },
  {
    title: "Theme, language and accessibility",
    summary: "Light, dark and forced-colour themes, Brandforge kits, a language picker, and keyboard and screen-reader notes on every page.",
    links: [
      { slug: "brand-kits", label: "Use your brand" },
      { slug: "theme", label: "Theme" },
      { slug: "locale", label: "Language" },
    ],
  },
] as const;

/** Where the site remembers the reader's theme: `useTheme` in App.vue and the pre-paint `theme-init.js` read it. */
export const THEME_KEY = "ui-demo.theme.v1";

/** The release notes: what changed in each version. */
export const CHANGELOG_URL = sourceUrl("CHANGELOG.md");
