/** One section of a page's help: a heading and a few short points. */
export interface PageHelpSection {
  heading: string;
  items: readonly string[];
}

/** The help of one page, defined once next to the page (a route's `meta`, a page's own constant). */
export interface PageHelp {
  title: string;
  /** One or two sentences under the title. */
  intro?: string | undefined;
  sections?: readonly PageHelpSection[] | undefined;
}
