// B-261225-pages-look-designed-by-default: `plainElementProblems` (`@evocaslab/ui/testing/plain-elements`) reads the
// browser's computed styles, so it is tested here and not in jsdom.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { expect, test } from "@playwright/test";

import { plainElementProblems } from "../src/testing/plainElements.js";

const rules = async (page: import("@playwright/test").Page): Promise<string[]> => (await page.evaluate(plainElementProblems)).map((problem) => problem.rule).sort();
const html = (body: string, style = ""): string => `<!doctype html><html lang="en"><head><title>t</title><style>${style}</style></head><body>${body}</body></html>`;
const HEADING = "<header><h1>Orders</h1><p>Every order of this month.</p></header>";

test("names a bare page: no heading and browser-default controls", async ({ page }) => {
  await page.setContent(html(`<input type="search" aria-label="Find"><button>Go</button><select aria-label="Pick"><option>a</option></select>`));
  expect(await rules(page)).toEqual(["no-heading", "plain-control", "plain-control", "plain-control"]);
});

test("a dark colour scheme does not hide a default control", async ({ page }) => {
  await page.setContent(html(`${HEADING}<button>Go</button><input aria-label="x">`, ":root { color-scheme: dark; }"));
  expect(await rules(page)).toEqual(["plain-control", "plain-control"]);
});

test("styled controls, a hidden one and an excused one pass", async ({ page }) => {
  const body = `${HEADING}<button class="a">Go</button><input type="checkbox" aria-label="x"><button hidden>No</button>
    <div data-ui-plain="a third-party widget"><button>Theirs</button></div>`;
  await page.setContent(html(body, ".a { border: 0; border-radius: 6px; }"));
  expect(await rules(page)).toEqual([]);
});

test("an empty reason excuses nothing", async ({ page }) => {
  await page.setContent(html(`${HEADING}<div data-ui-plain=""><button>Go</button></div>`));
  expect(await rules(page)).toEqual(["plain-control"]);
});

test("a heading with no text under it, and two main actions", async ({ page }) => {
  const action = `<a href="#x" class="ui-action ui-action--primary">Add</a>`;
  await page.setContent(html(`<h1>Orders</h1>${action}${action}<div role="dialog" class="ui-dialog">${action}</div>`));
  expect(await rules(page)).toEqual(["many-primary", "no-description"]);
});

test("a paragraph elsewhere in the bar does not describe the page", async ({ page }) => {
  await page.setContent(html(`<header><div><h1>Orders</h1></div><div><p>Connected</p></div></header>`));
  expect(await rules(page)).toEqual(["no-description"]);
});

test("a second main heading is named, and a subtitle far from the first does not describe it", async ({ page }) => {
  await page.setContent(html(`<header><h1>Orders</h1></header><main><h1>Again</h1><p class="ui-page__subtitle">Text.</p></main>`));
  expect(await rules(page)).toEqual(["many-headings", "no-description"]);
});

test("a hand-made table and tab list are named, the kit's are not", async ({ page }) => {
  const table = "<table><tr><td>1</td></tr></table>";
  await page.setContent(html(`${HEADING}<div class="ui-page"><section><div>${table}</div></section></div><div role="tablist">tabs</div>
    <div class="ui-data-table">${table}</div><div class="v-table"><div>${table}</div></div>`));
  expect(await rules(page)).toEqual(["hand-made", "hand-made"]);
});

test("the kit's own plain-HTML pages are clean", async ({ page }) => {
  const origin = "http://static.test";
  const root = process.cwd();
  await page.route(`${origin}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    const file = resolve(root, path.startsWith("/src/static/") ? `.${path}` : `demo${path}`);
    await route.fulfill({ contentType: path.endsWith(".css") ? "text/css" : "text/html", body: readFileSync(file) });
  });
  for (const name of ["static-home.html", "static-reading.html"]) {
    await page.goto(`${origin}/${name}`);
    expect(await page.evaluate(plainElementProblems), name).toEqual([]);
  }
});
