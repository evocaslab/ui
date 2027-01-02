// `walkPages` (`@evocaslab/ui/testing/page-walk`): for every kind of fault one page that has it and nothing else, and
// the same page without it, which must be clean.
import { expect, test, type Page } from "@playwright/test";

import { walkLines, walkPages, type WalkKind, type WalkOptions, type WalkState } from "../src/testing/pageWalk.js";

const ORIGIN = "http://walk.test";
const BASE = `
  :root { color-scheme: light dark; }
  body { margin: 0; font: 16px/1.5 sans-serif; background: light-dark(#fff, #111); color: light-dark(#111, #eee); }
  button, .link { min-height: 44px; min-width: 44px; font: inherit; }
  :focus-visible { outline: 2px solid light-dark(#003, #ffd); }`;

type Body = string | ((state: WalkState) => string);

function serve(body: Body) {
  return async (page: Page, state: WalkState): Promise<void> => {
    const html = typeof body === "string" ? body : body(state);
    await page.route(`${ORIGIN}/**`, (route) =>
      route.fulfill({ contentType: "text/html; charset=utf-8", body: `<!doctype html><html lang="${state.language}"><head><title>t</title><style>${BASE}</style></head><body>${html}</body></html>` }),
    );
  };
}

const PAGE = `${ORIGIN}/`;
const one: Omit<WalkOptions, "setUp"> = { pages: [PAGE], rows: ["one"], languages: ["en"] };

const cases: { name: string; kind: WalkKind; faulty: Body; clean: Body }[] = [
  {
    name: "a block wider than a phone, against one that scrolls in its own box",
    kind: "side-scroll",
    faulty: `<h1>Orders</h1><div style="width:600px">Wide</div>`,
    clean: `<h1>Orders</h1><div style="overflow-x:auto"><div style="width:600px">Wide</div></div>`,
  },
  {
    name: "a word cut by its box, against dots with the full text in a title",
    kind: "cut",
    faulty: `<p style="width:80px;overflow:hidden;white-space:nowrap">Найвідповідальніший</p>`,
    clean: `<p title="Найвідповідальніший" style="width:80px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">Найвідповідальніший</p>`,
  },
  {
    name: "dots with the full text nowhere, against a text that fits",
    kind: "cut",
    faulty: `<p style="width:80px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">Найвідповідальніший</p>`,
    clean: `<p style="width:300px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">Найвідповідальніший</p>`,
  },
  {
    name: "a second line under the edge of a fixed height, against a closed section",
    kind: "cut",
    faulty: `<p style="width:120px;height:24px;overflow:hidden">Two lines of text here</p>`,
    clean: `<div style="height:0;overflow:hidden"><p style="width:120px">Two lines of text here</p></div>`,
  },
  {
    name: "text past the edge of a page that hides it, against a slide out of view",
    kind: "cut",
    faulty: `<style>html { overflow-x: hidden }</style><p style="margin-left:300px;width:200px;white-space:nowrap">Some longer words here for all to read at once</p>`,
    clean: `<style>html { overflow-x: hidden }</style><p style="position:absolute;left:2000px">Some words</p><p>Here</p>`,
  },
  {
    name: "a number clipped by a round button, against one hung on the button",
    kind: "cut",
    faulty: `<button aria-label="Notices" style="position:relative;overflow:hidden;border-radius:50%;width:44px"><span style="position:absolute;top:-8px;right:-8px;font-size:14px">27</span></button>`,
    clean: `<div style="position:relative;width:44px"><button aria-label="Notices" style="overflow:hidden;border-radius:50%;width:44px">&nbsp;</button><span style="position:absolute;top:0;right:-20px;font-size:14px">27</span></div>`,
  },
  {
    name: "a field past the edge of its card, against a column that may shrink",
    kind: "cut",
    faulty: `<form style="display:grid;grid-template-columns:1fr 1fr;width:300px;border:1px solid"><input aria-label="a" style="min-width:160px;height:44px"><input aria-label="b" style="min-width:160px;height:44px"></form>`,
    clean: `<form style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);width:300px;border:1px solid"><input aria-label="a" style="width:100%;box-sizing:border-box;height:44px"><input aria-label="b" style="width:100%;box-sizing:border-box;height:44px"></form>`,
  },
  {
    name: "a long list with its own bar in a long page, against the same list in a page that fits",
    kind: "double-scroll",
    faulty: `<style>*{scrollbar-width:none}</style><div style="height:600px;overflow-y:auto"><div style="height:3000px">List</div></div><p style="margin-top:600px">End</p>`,
    clean: `<style>*{scrollbar-width:none}</style><div style="height:600px;overflow-y:auto"><div style="height:3000px">List</div></div>`,
  },
  {
    name: "a bottom bar on the last line of a page, against a page with room for it",
    kind: "covered",
    faulty: `<div style="height:1500px">Long</div><p style="margin:0">The last line</p><nav style="position:fixed;bottom:0;left:0;right:0;height:60px;background:light-dark(#ddd,#333)">Bar</nav>`,
    clean: `<div style="height:1500px">Long</div><p style="margin:0 0 60px">The last line</p><nav style="position:fixed;bottom:0;left:0;right:0;height:60px;background:light-dark(#ddd,#333)">Bar</nav>`,
  },
  {
    name: "a message on the buttons of the bottom bar, against one above it",
    kind: "covered",
    faulty: `<nav style="position:fixed;bottom:0;left:0"><button>Home</button></nav><div style="position:fixed;bottom:0;left:0;width:200px;height:50px;background:light-dark(#ddd,#333)">Saved</div>`,
    clean: `<nav style="position:fixed;bottom:0;left:0"><button>Home</button></nav><div style="position:fixed;bottom:60px;left:0;width:200px;height:50px;background:light-dark(#ddd,#333)">Saved</div>`,
  },
  {
    name: "two texts on one spot, against a filled badge over a text",
    kind: "overlap",
    faulty: `<div style="position:relative"><p>First words</p><p style="position:absolute;top:0;left:0;margin:0">Second words</p></div>`,
    clean: `<div style="position:relative"><p style="margin:0">First words</p><p style="position:absolute;top:0;left:0;margin:0;background:light-dark(#fff,#111)">Second words</p></div>`,
  },
  {
    name: "a small button, against one whose area is larger than its box and a link in a sentence",
    kind: "small-target",
    faulty: `<button style="min-height:0;min-width:0;height:30px;width:30px">x</button>`,
    clean: `<style>.big { position: relative; margin: 20px; min-height: 0; min-width: 0; height: 30px; width: 30px } .big::before { content: ""; position: absolute; inset: -10px }</style>
      <button class="big">x</button><p>Read the <a href="#a" style="color:inherit">rules</a> first.</p>`,
  },
  {
    name: "a bare checkbox, against one with a large label",
    kind: "small-target",
    faulty: `<input type="checkbox" aria-label="Pick">`,
    clean: `<label style="display:inline-flex;align-items:center;min-height:44px;min-width:44px"><input type="checkbox"> Pick</label>`,
  },
  {
    name: "grey letters on white, against the same grey on a disabled button and large ones",
    kind: "low-contrast",
    faulty: `<p style="color:#999;background:#fff">Pale words</p>`,
    clean: `<p style="color:#666;background:#fff">Words</p><button disabled style="color:#999;background:#fff">Off</button><p style="color:#888;background:#fff;font-size:30px">Large</p>`,
  },
  {
    name: "a red that is right on white and too dark in the dark theme, against one per theme",
    kind: "low-contrast",
    faulty: `<p style="color:#b00020">Delete</p>`,
    clean: `<p style="color:light-dark(#b00020,#ff8a9a)">Delete</p>`,
  },
  {
    name: "letters made pale by a see-through box, against a picture nobody can judge",
    kind: "low-contrast",
    faulty: `<div style="opacity:.4"><p>Pale words</p></div>`,
    clean: `<div style="opacity:.95"><p>Words</p></div><p style="background:linear-gradient(#fff,#000);color:#888">On a picture</p>`,
  },
  {
    name: "a notice that pushes the page down, against one with its place kept",
    kind: "jump",
    faulty: `<div id="n"></div><main style="height:500px;background:light-dark(#eee,#222)">Main words</main><script>setTimeout(() => { n.style.height = "200px" }, 300)</script>`,
    clean: `<div id="n" style="height:200px"></div><main style="height:500px;background:light-dark(#eee,#222)">Main words</main><script>setTimeout(() => { n.textContent = "Notice" }, 300)</script>`,
  },
  {
    name: "a button without a focus mark, against one marked by the box around it",
    kind: "hidden-focus",
    faulty: `<style>button:focus-visible { outline: 0 }</style><button>Save</button>`,
    clean: `<style>button:focus-visible { outline: 0 } div:focus-within { box-shadow: 0 0 0 3px light-dark(#003, #ffd) }</style><div><button>Save</button></div>`,
  },
  {
    name: "an app's button rule on a library button, against the same rule in the app-base layer",
    kind: "repainted",
    faulty: `<style>.ui-action { background: transparent; color: inherit; border: 1px solid } button:not(.v-btn) { background: #c60; color: #000 }</style><button class="ui-action">Save</button>`,
    clean: `<style>@layer app-base { button:not(.v-btn) { background: #c60; color: #000 } } .ui-action { background: transparent; color: inherit; border: 1px solid }</style>
      <button class="ui-action">Save</button><style>button.mine { background: #c60; color: #000 }</style><button class="mine">Own</button>`,
  },
];

test("repainted names the rule and leaves it as it was", async ({ context }) => {
  const setUp = serve(`<style>.ui-list__btn { color: inherit } button:not(.v-btn) { background: rgb(255, 140, 0); color: #000 }</style><button class="ui-list__btn">Sort</button>`);
  const findings = await walkPages(context, { ...one, setUp, widths: [360, 1280] });
  expect(findings).toHaveLength(1);
  expect(findings[0]).toMatchObject({ kind: "repainted", where: "everywhere" });
  expect(findings[0]?.detail).toContain("rgb(255, 140, 0)");
  expect(findings[0]?.detail).toContain("button:not(.v-btn)");
});

for (const { name, kind, faulty, clean } of cases) {
  test(`${kind}: ${name}`, async ({ context }) => {
    // What draws a jump is late on purpose: `ready` waits for it.
    const ready = async (page: Page): Promise<void> => {
      if (kind === "jump") await page.waitForTimeout(500);
    };
    const bad = await walkPages(context, { ...one, ready, setUp: serve(faulty) });
    expect(walkLines(bad)).not.toEqual([]);
    expect(new Set(bad.map((finding) => finding.kind))).toEqual(new Set([kind]));
    expect(walkLines(await walkPages(context, { ...one, ready, setUp: serve(clean) }))).toEqual([]);
  });
}

test("says so when the language or the theme was not switched", async ({ context }) => {
  const fixed = async (page: Page): Promise<void> => {
    await page.route(`${ORIGIN}/**`, (route) => route.fulfill({ contentType: "text/html", body: `<!doctype html><html lang="en"><title>t</title><body style="background:#fff;color:#111"><p>Words</p>` }));
  };
  const lines = walkLines(await walkPages(context, { pages: [PAGE], rows: ["one"], setUp: fixed }));
  expect(lines).toHaveLength(2);
  expect(lines.join("\n")).toContain(`asked for "uk", the page says lang="en"`);
  expect(lines.join("\n")).toContain("the same colours in light and dark");
});

test("rows are one finding with a count, and it says where it was seen", async ({ context }) => {
  const rows = { empty: 0, one: 1, many: 30 };
  const list: Body = ({ rows: amount, language }) =>
    `<ul>${`<li><button style="min-width:0;width:${language === "uk" ? "20" : "60"}px;padding:0">x</button></li>`.repeat(rows[amount])}</ul>`;
  const findings = await walkPages(context, { pages: [PAGE], setUp: serve(list) });
  expect(findings).toHaveLength(1);
  expect(findings[0]).toMatchObject({ kind: "small-target", count: 30, where: "360 and 768 px, uk, one and many" });
});

test("what is allowed is left out, and only with a reason", async ({ context }) => {
  const setUp = serve(`<div class="theirs"><button style="min-width:0;width:20px;padding:0">x</button></div>`);
  const allow = { kind: "small-target", selector: ".theirs", reason: "a third-party widget" } as const;
  expect(await walkPages(context, { ...one, setUp, allow: [allow] })).toEqual([]);
  expect(await walkPages(context, { ...one, setUp, allow: [{ ...allow, kind: "overlap" }] })).toHaveLength(1);
  await expect(walkPages(context, { ...one, setUp, allow: [{ ...allow, reason: " " }] })).rejects.toThrow("without a reason");
});
