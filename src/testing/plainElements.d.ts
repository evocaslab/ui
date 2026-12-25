export interface PlainElementProblem {
  rule: "plain-control" | "no-heading" | "no-description" | "many-primary" | "hand-made";
  /** Tag, id, first classes and a little text; empty when the page as a whole is at fault. */
  element: string;
}

/** See plainElements.js; in Playwright: `await page.evaluate(plainElementProblems)`. */
export function plainElementProblems(root?: Document): PlainElementProblem[];
