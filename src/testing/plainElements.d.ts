export interface PlainElementProblem {
  rule: "plain-control" | "no-heading" | "no-description" | "many-headings" | "many-primary" | "hand-made";
  /** Tag, id, first classes and a little text; empty when the page as a whole is at fault. */
  element: string;
}

/** See plainElements.js; in Playwright: `await page.evaluate(plainElementProblems)`. */
// `void` so that `page.evaluate(plainElementProblems)`, with no argument, type-checks.
export function plainElementProblems(root?: Document | void): PlainElementProblem[];
